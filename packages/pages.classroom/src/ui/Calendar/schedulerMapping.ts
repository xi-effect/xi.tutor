import type { GetEventInstanceDetailsResponseDto } from 'common.api';
import { extractInstanceSlot, normalizeEventInstanceDetailsResponse } from 'common.services';
import { getDateLocale } from 'common.ui';
import { instantToWallClock } from 'common.utils';
import type { ICalendarEvent, ScheduleItem, ScheduleLessonRow } from 'modules.calendar';
import { resolveSchedulerStartsAt } from 'modules.calendar';

export { getScheduleQueryRange } from 'modules.calendar';

const getCalendarEventId = (item: ScheduleItem): string => {
  const instance = item.eventInstance;

  if ('id' in instance) {
    return instance.id;
  }

  return `${item.eventId}:${item.instanceKind}:${item.instanceIndex ?? 'unknown'}:${item.startsAt}`;
};

export const mapScheduleItemToCalendarEvent = (
  item: ScheduleItem,
  timeZone?: string,
): ICalendarEvent => ({
  id: getCalendarEventId(item),
  title: item.title,
  start: instantToWallClock(item.startsAt, timeZone),
  end: instantToWallClock(item.endsAt, timeZone),
  type: 'lesson',
  isCancelled: item.cancelledAt != null,
  lessonInfo: {
    studentName: item.title,
    lessonType: 'individual',
    description: item.description ?? undefined,
    classroomId: item.classroomId ?? undefined,
  },
  scheduler: {
    eventId: item.eventId,
    startsAt: item.startsAt,
    eventInstanceId: 'id' in item.eventInstance ? item.eventInstance.id : undefined,
    instanceKind: item.instanceKind,
    repetitionKind: item.repetitionKind,
    repetitionModeId:
      'repetition_mode_id' in item.eventInstance
        ? item.eventInstance.repetition_mode_id
        : undefined,
    instanceIndex: item.instanceIndex,
    cancelledAt: item.cancelledAt,
    weeklyBitmask:
      item.repetitionMode?.kind === 'weekly'
        ? (item.repetitionMode.weekly_starting_bitmask ?? undefined)
        : undefined,
  },
});

export const mapScheduleItemsToCalendarEvents = (
  items: ScheduleItem[],
  timeZone?: string,
): ICalendarEvent[] => items.map((item) => mapScheduleItemToCalendarEvent(item, timeZone));

/**
 * Событие для модалки из GET инстанса.
 * Название карточки — override, если он задан, иначе event.name.
 */
export const mapInstanceDetailsToCalendarEvent = (
  details: GetEventInstanceDetailsResponseDto,
  classroomId: number,
): ICalendarEvent => {
  const event = details.event;
  const slot = extractInstanceSlot(details);
  const normalized = normalizeEventInstanceDetailsResponse(details);

  if (slot == null || event == null) {
    const fallbackStart = new Date();
    const fallbackEnd = new Date(fallbackStart.getTime() + 60 * 60 * 1000);
    return {
      id: 'unknown',
      title: '',
      start: fallbackStart,
      end: fallbackEnd,
      type: 'lesson',
      lessonInfo: { studentName: '', lessonType: 'individual', classroomId },
    };
  }

  let repetitionModeId: string | undefined;
  let instanceIndex: number | null = null;
  let repetitionKind: 'daily' | 'weekly' | null = details.kind === 'sole' ? null : 'weekly';

  if (details.kind === 'repeated_virtual') {
    repetitionModeId = details.repetition_mode_id;
    instanceIndex = details.instance_index;
    if (details.repetition_mode?.kind != null) repetitionKind = details.repetition_mode.kind;
  }

  if (details.kind === 'repeated_persisted') {
    repetitionModeId = details.repetition_mode_id ?? details.repetition_mode?.id;
    instanceIndex = details.instance_index ?? null;
    if (details.repetition_mode?.kind != null) repetitionKind = details.repetition_mode.kind;
  }

  const { startsAt, endsAt, instanceId, cancelledAt } = slot;
  const title = normalized?.name || event.name || '';
  const description = normalized?.description ?? event.description ?? undefined;
  const effectiveClassroomId = event.classroom_id ?? classroomId;

  return {
    id: instanceId ?? `${event.id}:${details.kind}:${instanceIndex ?? 'unknown'}:${startsAt}`,
    title,
    start: instantToWallClock(startsAt),
    end: instantToWallClock(endsAt),
    type: 'lesson',
    isCancelled: cancelledAt != null,
    lessonInfo: {
      studentName: title,
      lessonType: 'individual',
      description: description ?? undefined,
      classroomId: effectiveClassroomId ?? undefined,
    },
    scheduler: {
      eventId: event.id,
      startsAt,
      eventInstanceId: instanceId,
      instanceKind: details.kind,
      repetitionKind,
      repetitionModeId,
      instanceIndex: instanceIndex ?? undefined,
      cancelledAt,
    },
  };
};

export const mapCalendarEventsToDayLessons = (events: ICalendarEvent[]): ScheduleLessonRow[] =>
  events.map((event) => ({
    id: event.scheduler?.eventId ?? Number(event.id),
    classroomId: event.lessonInfo?.classroomId,
    startAt: event.start,
    startTime: event.start.toLocaleTimeString(getDateLocale(), {
      hour: '2-digit',
      minute: '2-digit',
    }),
    endTime: event.end.toLocaleTimeString(getDateLocale(), {
      hour: '2-digit',
      minute: '2-digit',
    }),
    subject: event.lessonInfo?.subject ?? event.title,
    description: event.lessonInfo?.description,
    studentName: event.lessonInfo?.studentName ?? event.title,
    studentId: event.lessonInfo?.teacherId ?? 0,
    weeklyBitmask: event.scheduler?.weeklyBitmask,
    schedulerMeta: event.scheduler
      ? {
          eventId: event.scheduler.eventId,
          startsAt: resolveSchedulerStartsAt(event.scheduler.startsAt, event.start),
          instanceKind: event.scheduler.instanceKind,
          eventInstanceId: event.scheduler.eventInstanceId,
          repetitionModeId: event.scheduler.repetitionModeId,
          instanceIndex: event.scheduler.instanceIndex,
          repetitionKind: event.scheduler.repetitionKind,
        }
      : undefined,
  }));
