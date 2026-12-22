import { useCallback, useState } from 'react';
import { ChangeLessonModal, type ChangeLessonFormData } from 'features.lesson.change';
import type { ScheduleLessonRow } from '../ui/types';
import { useLessonClassroomPresentation } from './useLessonClassroomPresentation';
import { useLessonEditMetadata } from './useLessonEditMetadata';

export type UseChangeLessonModalOptions = {
  /** Как у LessonCard внутри одного кабинета — без блока предмет/кабинет в модалке */
  hideClassroomAndSubject?: boolean;
  onSaveLesson?: (lesson: ScheduleLessonRow, data: ChangeLessonFormData) => void;
};

/**
 * Состояние и разметка {@link ChangeLessonModal} для одного занятия в списке (см. {@link useCancelLessonModal}).
 */
export const useChangeLessonModal = (
  lesson: ScheduleLessonRow,
  { onSaveLesson, hideClassroomAndSubject = false }: UseChangeLessonModalOptions,
) => {
  const [open, setOpen] = useState(false);

  const { classroomName, avatarUserId, subjectName } = useLessonClassroomPresentation({
    classroomId: lesson.classroomId,
    fallbackClassroomName: lesson.studentName,
    fallbackAvatarUserId: lesson.studentId,
    enabled: !hideClassroomAndSubject,
  });

  const editMetadata = useLessonEditMetadata({
    enabled: open,
    classroomId: lesson.classroomId,
    instanceKind: lesson.schedulerMeta?.instanceKind,
    eventInstanceId: lesson.schedulerMeta?.eventInstanceId,
    repetitionModeId: lesson.schedulerMeta?.repetitionModeId,
    instanceIndex: lesson.schedulerMeta?.instanceIndex,
    fallbackTitle: lesson.subject,
    fallbackDescription: lesson.description ?? '',
    fallbackRepetitionKind: lesson.schedulerMeta?.repetitionKind ?? null,
    fallbackWeeklyBitmask: lesson.weeklyBitmask,
    fallbackStartsAt: lesson.schedulerMeta?.startsAt,
    fallbackStartTime: lesson.startTime,
    fallbackEndTime: lesson.endTime,
    fallbackOccurrenceStart: lesson.startAt ?? null,
  });

  const handleSave = useCallback(
    (data: ChangeLessonFormData) => {
      onSaveLesson?.(lesson, data);
    },
    [lesson, onSaveLesson],
  );

  const changeLessonModal = (
    <ChangeLessonModal
      open={open}
      onOpenChange={setOpen}
      hideClassroomAndSubject={hideClassroomAndSubject}
      subjectName={subjectName}
      classroomName={classroomName}
      classroomLineUserId={avatarUserId ?? lesson.studentId ?? 0}
      repeating={editMetadata.repeating}
      metadataLoading={editMetadata.loading}
      metadataError={editMetadata.error}
      onRetryMetadata={editMetadata.retry}
      defaultTitle={editMetadata.repeating ? editMetadata.seriesTitle : lesson.subject}
      defaultDescription={
        editMetadata.repeating ? editMetadata.seriesDescription : (lesson.description ?? '')
      }
      defaultInstanceTitle={editMetadata.instanceTitle}
      defaultInstanceDescription={editMetadata.instanceDescription}
      seriesRepetition={editMetadata.seriesRepetition}
      instanceStartsAt={editMetadata.occurrenceStart}
      instanceEndsAt={editMetadata.occurrenceEnd}
      onSave={handleSave}
    />
  );

  return {
    changeModalOpen: open,
    setChangeModalOpen: setOpen,
    changeLessonModal,
  };
};
