import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeLessonFormData } from 'features.lesson.change';
import { CancelLessonModal } from 'features.lesson.cancel';
import { LessonInfoModal } from 'features.lesson.info';
import {
  useCurrentUser,
  useGetClassroom,
  useGetClassroomStudent,
  useStudentEventInstanceDetails,
  useStudentRepeatedEventInstanceDetails,
  useTutorEventInstanceDetails,
  useTutorRepeatedEventInstanceDetails,
} from 'common.services';
import { isClassroomOnPause } from 'common.api';
import { normalizeEventInstanceDetailsResponse } from 'common.services';
import { formatLessonDate } from 'features.lesson.info';
import type { ICalendarEvent } from '../ui/types';
import { instantToWallClock } from 'common.utils';
import { useAppTimeZone } from 'common.ui';
import { resolveSchedulerStartsAt, timeToString, toSeriesRepetition } from '../utils';
import { useCalendarEvents } from '../store/eventsStore';
import { useLessonClassroomPresentation } from './useLessonClassroomPresentation';
import { StartLessonButton } from 'features.lesson.start';

function safeTimeToString(primary: string | undefined | null, fallback: Date): string {
  if (primary != null && primary.length > 0) {
    const d = instantToWallClock(primary);
    if (!isNaN(d.getTime())) return timeToString(d);
  }
  const fb = new Date(fallback);
  if (!isNaN(fb.getTime())) return timeToString(fb);
  return '';
}

function resolveLessonDate(
  event: ICalendarEvent,
  instanceDetails?: { starts_at?: string },
): string | null {
  const raw = instanceDetails?.starts_at;
  if (raw != null && raw.length > 0) {
    const d = instantToWallClock(raw);
    if (Number.isFinite(d.getTime())) return formatLessonDate(d);
  }
  const d = new Date(event.start);
  if (Number.isFinite(d.getTime())) return formatLessonDate(d);
  return null;
}

function mapEventToLessonInfo(
  event: ICalendarEvent,
  instanceDetails?: {
    name?: string;
    description: string | null;
    starts_at: string;
    ends_at: string;
  },
) {
  const startTime = event.isAllDay
    ? null
    : safeTimeToString(instanceDetails?.starts_at, event.start);
  const endTime = event.isAllDay ? null : safeTimeToString(instanceDetails?.ends_at, event.end);
  const lessonDate = resolveLessonDate(event, instanceDetails);
  const lessonTitle = instanceDetails?.name ?? event.title ?? '';
  const rawSubject = event.lessonInfo?.subject ?? '';
  const rawSubjectTrimmed = rawSubject.trim();
  /** Отдельная строка предмета из события — только если не дублирует название занятия (имя слота ≠ учебный предмет). */
  const subject =
    rawSubjectTrimmed.length > 0 && rawSubjectTrimmed !== lessonTitle.trim()
      ? rawSubjectTrimmed
      : '';
  const rawDesc = instanceDetails?.description ?? event.lessonInfo?.description;
  const desc = rawDesc?.trim();
  const lessonDescription = desc != null && desc.length > 0 ? desc : undefined;
  return { subject, lessonTitle, lessonDescription, startTime, endTime, lessonDate };
}

export type UseLessonInfoModalOptions = {
  onReschedule?: (event: ICalendarEvent) => void;
  onSaveLesson?: (event: ICalendarEvent, data: ChangeLessonFormData) => void;
};

/**
 * Одна модалка «Информация о занятии» на выбранное событие — для канбана и мобильного списка.
 * Передайте `onReschedule` (например из `features.lesson.move`), чтобы открыть перенос занятия.
 */
export const useLessonInfoModal = ({
  onReschedule,
  onSaveLesson,
}: UseLessonInfoModalOptions = {}) => {
  const events = useCalendarEvents();
  const timeZone = useAppTimeZone();
  const [selectedEvent, setSelectedEvent] = useState<ICalendarEvent | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  /** Актуальная версия события из стора после рефетча расписания (PATCH и т.д.) */
  const resolvedEvent = useMemo(() => {
    if (selectedEvent == null) return null;
    return events.find((e) => e.id === selectedEvent.id) ?? selectedEvent;
  }, [events, selectedEvent]);

  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';

  const classroomId = resolvedEvent?.lessonInfo?.classroomId;
  const tutorClassroomQuery = useGetClassroom(classroomId ?? 0, !isTutor || classroomId == null);
  const studentClassroomQuery = useGetClassroomStudent(
    classroomId ?? 0,
    isTutor || classroomId == null,
  );

  const classroomQuery = isTutor ? tutorClassroomQuery : studentClassroomQuery;
  const isPaused = isClassroomOnPause(classroomQuery.data?.status);

  const eventInstanceId = resolvedEvent?.scheduler?.eventInstanceId ?? '';
  const canFetchInstanceDetails =
    classroomId != null && eventInstanceId.length > 0 && resolvedEvent != null;

  const tutorInstanceDetailsQuery = useTutorEventInstanceDetails({
    classroomId: classroomId ?? 0,
    eventInstanceId,
    enabled: isTutor && canFetchInstanceDetails,
  });

  const studentInstanceDetailsQuery = useStudentEventInstanceDetails({
    classroomId: classroomId ?? 0,
    eventInstanceId,
    enabled: !isTutor && canFetchInstanceDetails,
  });

  const repetitionModeId = resolvedEvent?.scheduler?.repetitionModeId ?? '';
  const repeatedInstanceIndex = resolvedEvent?.scheduler?.instanceIndex;
  const isRepeatedVirtual = resolvedEvent?.scheduler?.instanceKind === 'repeated_virtual';
  const isRepeatedPersisted = resolvedEvent?.scheduler?.instanceKind === 'repeated_persisted';
  const canFetchRepeatedInstanceDetails =
    classroomId != null &&
    repetitionModeId.length > 0 &&
    typeof repeatedInstanceIndex === 'number' &&
    Number.isInteger(repeatedInstanceIndex) &&
    repeatedInstanceIndex >= 0;
  const fetchRepeatedDetails =
    canFetchRepeatedInstanceDetails &&
    (isRepeatedVirtual || (isRepeatedPersisted && eventInstanceId.length === 0));

  const tutorRepeatedInstanceDetailsQuery = useTutorRepeatedEventInstanceDetails({
    classroomId: classroomId ?? 0,
    repetitionModeId,
    instanceIndex: typeof repeatedInstanceIndex === 'number' ? repeatedInstanceIndex : -1,
    enabled: isTutor && fetchRepeatedDetails,
  });

  const studentRepeatedInstanceDetailsQuery = useStudentRepeatedEventInstanceDetails({
    classroomId: classroomId ?? 0,
    repetitionModeId,
    instanceIndex: typeof repeatedInstanceIndex === 'number' ? repeatedInstanceIndex : -1,
    enabled: !isTutor && fetchRepeatedDetails,
  });

  const repeatedInstanceDetailsQuery = isTutor
    ? tutorRepeatedInstanceDetailsQuery
    : studentRepeatedInstanceDetailsQuery;

  const scheduleTimesLoading =
    isTutor &&
    isRepeatedVirtual &&
    canFetchRepeatedInstanceDetails &&
    repeatedInstanceDetailsQuery.isPending;

  const rawInstanceDetails = isTutor
    ? fetchRepeatedDetails
      ? tutorRepeatedInstanceDetailsQuery.data
      : tutorInstanceDetailsQuery.data
    : fetchRepeatedDetails
      ? studentRepeatedInstanceDetailsQuery.data
      : studentInstanceDetailsQuery.data;

  const editDetailsQuery = fetchRepeatedDetails
    ? isTutor
      ? tutorRepeatedInstanceDetailsQuery
      : studentRepeatedInstanceDetailsQuery
    : isTutor
      ? tutorInstanceDetailsQuery
      : studentInstanceDetailsQuery;
  const repeatingLesson = isRepeatedVirtual || isRepeatedPersisted;
  const canLoadRepeatingDetails = fetchRepeatedDetails || canFetchInstanceDetails;
  const repeatingMetadataLoading =
    repeatingLesson && canLoadRepeatingDetails && editDetailsQuery.isPending;

  const instanceDetails = normalizeEventInstanceDetailsResponse(rawInstanceDetails);
  const repeatingMetadataError =
    repeatingLesson &&
    !repeatingMetadataLoading &&
    (!canLoadRepeatingDetails ||
      editDetailsQuery.isError ||
      (editDetailsQuery.isSuccess && instanceDetails == null));
  const seriesRepetition = repeatingLesson
    ? toSeriesRepetition({
        kind: instanceDetails?.repetitionKind ?? resolvedEvent?.scheduler?.repetitionKind,
        weeklyBitmaskUtc:
          instanceDetails?.weeklyBitmaskUtc ?? resolvedEvent?.scheduler?.weeklyBitmask,
        startsAt: instanceDetails?.repetitionStartsAt ?? resolvedEvent?.scheduler?.startsAt,
        seriesStartsAt: instanceDetails?.repetitionStartsAt,
        durationSeconds: instanceDetails?.repetitionDurationSeconds,
        activePeriodDays: instanceDetails?.repetitionActivePeriodDays,
        timeZone,
        fallbackStartTime: resolvedEvent?.start != null ? timeToString(resolvedEvent.start) : null,
        fallbackEndTime: resolvedEvent?.end != null ? timeToString(resolvedEvent.end) : null,
      })
    : null;

  const resolvedScheduleAt = useMemo(() => {
    const raw = instanceDetails?.starts_at;
    if (raw != null && raw.length > 0) {
      const d = instantToWallClock(raw, timeZone);
      if (Number.isFinite(d.getTime())) return d;
    }
    return resolvedEvent?.start;
  }, [instanceDetails?.starts_at, resolvedEvent?.start, timeZone]);

  const resolvedScheduleEndsAt = useMemo(() => {
    const raw = instanceDetails?.ends_at;
    if (raw != null && raw.length > 0) {
      const d = instantToWallClock(raw, timeZone);
      if (Number.isFinite(d.getTime())) return d;
    }
    return resolvedEvent?.end;
  }, [instanceDetails?.ends_at, resolvedEvent?.end, timeZone]);

  const changeLessonPresentation = useLessonClassroomPresentation({
    classroomId: resolvedEvent?.lessonInfo?.classroomId,
    fallbackClassroomName: resolvedEvent?.lessonInfo?.studentName ?? resolvedEvent?.title ?? '',
    fallbackAvatarUserId: resolvedEvent?.lessonInfo?.teacherId,
    enabled: resolvedEvent != null,
  });

  useEffect(() => {
    if (!resolvedEvent) {
      setCancelModalOpen(false);
    }
  }, [resolvedEvent]);

  const close = useCallback(() => {
    setSelectedEvent(null);
    setCancelModalOpen(false);
  }, []);

  const showCancelFlow =
    isTutor &&
    !isPaused &&
    classroomId != null &&
    resolvedEvent?.scheduler != null &&
    resolvedEvent.isCancelled !== true;

  const schedulerMetaForCancel = useMemo(() => {
    if (resolvedEvent?.scheduler == null) return null;
    return {
      eventId: resolvedEvent.scheduler.eventId,
      startsAt: resolveSchedulerStartsAt(
        instanceDetails?.starts_at ?? resolvedEvent.scheduler.startsAt,
        resolvedEvent.start,
      ),
      instanceKind: resolvedEvent.scheduler.instanceKind,
      eventInstanceId: resolvedEvent.scheduler.eventInstanceId,
      repetitionModeId: resolvedEvent.scheduler.repetitionModeId,
      instanceIndex: resolvedEvent.scheduler.instanceIndex,
    };
  }, [resolvedEvent, instanceDetails?.starts_at]);

  const lessonInfoModal =
    resolvedEvent != null ? (
      <>
        <LessonInfoModal
          open={!cancelModalOpen}
          onOpenChange={(o) => {
            if (!o) close();
          }}
          {...mapEventToLessonInfo(resolvedEvent, instanceDetails)}
          presentationSubjectName={changeLessonPresentation.subjectName}
          classroomId={classroomId}
          classroom={classroomQuery.data}
          classroomLoading={classroomId != null && classroomQuery.isLoading}
          startLessonSlot={
            classroomId != null ? (
              <StartLessonButton
                classroomId={classroomId}
                scheduledAt={resolvedScheduleAt}
                scheduledEndsAt={resolvedScheduleEndsAt}
                scheduleTimesLoading={scheduleTimesLoading}
                className="text-text-link bg-status-info-background hover:bg-action-primary-background-disabled/50 h-12 min-h-12"
              />
            ) : undefined
          }
          onReschedule={
            !isPaused && onReschedule != null ? () => onReschedule(resolvedEvent) : undefined
          }
          changeLesson={
            isTutor && !isPaused && resolvedEvent != null
              ? {
                  hideClassroomAndSubject: false,
                  subjectName: changeLessonPresentation.subjectName,
                  classroomName: changeLessonPresentation.classroomName,
                  classroomLineUserId:
                    changeLessonPresentation.avatarUserId ??
                    resolvedEvent.lessonInfo?.teacherId ??
                    0,
                  repeating: repeatingLesson,
                  metadataLoading: repeatingMetadataLoading,
                  metadataError: repeatingMetadataError,
                  onRetryMetadata: () => {
                    void editDetailsQuery.refetch();
                  },
                  defaultTitle: repeatingLesson
                    ? (instanceDetails?.seriesName ?? '')
                    : resolvedEvent.title,
                  defaultDescription: repeatingLesson
                    ? (instanceDetails?.seriesDescription ?? '')
                    : (resolvedEvent.lessonInfo?.description ?? ''),
                  defaultInstanceTitle: instanceDetails?.nameOverride ?? '',
                  defaultInstanceDescription: instanceDetails?.descriptionOverride ?? '',
                  seriesRepetition,
                  instanceStartsAt: resolvedScheduleAt,
                  instanceEndsAt: resolvedScheduleEndsAt,
                  onSave: (data) => onSaveLesson?.(resolvedEvent, data),
                }
              : undefined
          }
          onCancelClick={showCancelFlow ? () => setCancelModalOpen(true) : undefined}
        />
        {showCancelFlow ? (
          <CancelLessonModal
            open={cancelModalOpen}
            onOpenChange={setCancelModalOpen}
            classroomId={classroomId}
            schedulerMeta={schedulerMetaForCancel}
            onSuccess={close}
          />
        ) : null}
      </>
    ) : null;

  return {
    openLessonInfo: setSelectedEvent,
    closeLessonInfo: close,
    lessonInfoModal,
  };
};
