import { useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { External, Redo, Trash } from '@xipkg/icons';
import { UserProfile } from '@xipkg/userprofile';
import { useCurrentUser } from 'common.services';
import { useCancelLessonModal } from '../../../hooks';
import type { ScheduleLessonRow } from '../../types';
import { StartLessonButton } from 'features.lesson.start';
import { useLessonClassroomPresentation } from '../../../hooks/useLessonClassroomPresentation';
import { getScheduleLessonEndAt } from '../../../utils/getScheduleLessonEndAt';
import { formatLessonDuration } from '../../../utils/formatLessonDuration';
import { LessonCopy } from '../LessonCopy/LessonCopy';

export type NearestLessonCardProps = {
  lesson: ScheduleLessonRow;
  onReschedule?: () => void;
  /** Переопределяет переход на страницу расписания по кнопке внизу карточки */
  onScheduleNavigate?: () => void;
};

export const NearestLessonCard = ({
  lesson,
  onReschedule,
  onScheduleNavigate,
}: NearestLessonCardProps) => {
  const { t } = useTranslation('calendar');
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const canCancelLesson = lesson.schedulerMeta != null && lesson.classroomId != null;
  const { setCancelModalOpen, cancelLessonModal } = useCancelLessonModal(lesson);
  const { classroomName, avatarUserId, subjectName } = useLessonClassroomPresentation({
    classroomId: lesson.classroomId,
    fallbackClassroomName: lesson.studentName,
    fallbackAvatarUserId: lesson.studentId,
  });

  const title = lesson.subject.trim();
  const subjectLabel =
    subjectName != null && subjectName.trim().toLowerCase() !== title.toLowerCase()
      ? subjectName.trim()
      : null;
  const endAt = getScheduleLessonEndAt(lesson);
  const durationLabel =
    lesson.startAt != null && endAt != null ? formatLessonDuration(lesson.startAt, endAt, t) : null;

  const handleScheduleClick = () => {
    if (onScheduleNavigate) {
      onScheduleNavigate();
      return;
    }
    const filteredSearch = search.call ? { call: search.call } : {};
    navigate({
      to: '/schedule',
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        ...filteredSearch,
      }),
    });
  };

  return (
    <div className="border-border-focus bg-background-surface relative mr-5 flex w-[calc(100%-1.25rem)] flex-col gap-3 rounded-2xl border-2 p-4">
      <div className="flex flex-row items-start justify-between gap-2">
        <h3 className="text-m-base text-text-primary font-medium">{t('nearest_lesson')}</h3>
        {isTutor && canCancelLesson ? (
          <Button
            variant="none"
            size="s"
            className="text-text-secondary hover:bg-background-subtle h-7 w-7 min-w-7 p-0"
            aria-label={t('cancel_lesson')}
            onClick={() => setCancelModalOpen(true)}
          >
            <Trash className="fill-icon-secondary h-4 w-4" />
          </Button>
        ) : null}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="text-text-primary text-m-base leading-none font-medium tabular-nums">
          {lesson.startTime}
          <span className="text-text-disabled mx-1 font-normal">–</span>
          {lesson.endTime}
        </span>
        {durationLabel != null ? (
          <span className="text-text-disabled text-xs-base shrink-0 tabular-nums">
            {durationLabel}
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        {subjectLabel != null ? (
          <span className="text-text-secondary text-xs-base truncate font-medium">
            {subjectLabel}
          </span>
        ) : null}
        <UserProfile
          className="min-w-0"
          userId={avatarUserId ?? lesson.studentId}
          text={classroomName}
          size="s"
        />
        <LessonCopy
          classroomId={lesson.classroomId}
          instanceKind={lesson.schedulerMeta?.instanceKind}
          eventInstanceId={lesson.schedulerMeta?.eventInstanceId}
          repetitionModeId={lesson.schedulerMeta?.repetitionModeId}
          instanceIndex={lesson.schedulerMeta?.instanceIndex}
          fallbackTitle={title}
          fallbackDescription={lesson.description}
        />
      </div>

      <div className="flex w-full flex-col gap-2">
        {lesson.classroomId != null && (
          <StartLessonButton
            classroomId={lesson.classroomId}
            scheduledAt={lesson.startAt}
            scheduledEndsAt={endAt ?? undefined}
            className="h-8 w-full justify-center px-2"
          />
        )}
        {isTutor && onReschedule != null && (
          <Button
            type="button"
            variant="none"
            size="s"
            className="bg-background-page text-text-secondary hover:bg-background-subtle hover:text-text-primary h-8 min-h-8 p-0"
            onClick={onReschedule}
          >
            {t('reschedule')}
            <Redo className="fill-icon-primary ml-2 h-4 w-4" />
          </Button>
        )}
      </div>

      <Button
        type="button"
        variant="none"
        size="s"
        className="text-s-base text-text-secondary hover:text-text-primary inline-flex h-8 w-full cursor-pointer items-center gap-2 font-medium"
        onClick={handleScheduleClick}
      >
        {t('schedule')}
        <External className="fill-icon-secondary h-4 w-4" />
      </Button>

      {cancelLessonModal}
    </div>
  );
};
