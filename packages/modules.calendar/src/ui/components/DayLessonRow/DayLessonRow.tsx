import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { CornerUpRight, Edit05, Trash } from '@xipkg/icons';
import { UserProfile } from '@xipkg/userprofile';
import { Tooltip, TooltipContent, TooltipTrigger } from '@xipkg/tooltip';
import { useCurrentUser } from 'common.services';
import { useCancelLessonModal, useChangeLessonModal } from '../../../hooks';
import type { ScheduleLessonRow } from '../../types';
import { cn } from '@xipkg/utils';
import { StartLessonButton } from 'features.lesson.start';
import { useLessonClassroomPresentation } from '../../../hooks/useLessonClassroomPresentation';
import { useInView } from '../../../hooks/useInView';
import { getScheduleLessonEndAt } from '../../../utils/getScheduleLessonEndAt';
import { getScheduleLessonStartAt } from '../../../utils/getScheduleLessonStartAt';
import { formatLessonDuration } from '../../../utils/formatLessonDuration';
import { LessonCopy } from '../LessonCopy/LessonCopy';
import type { ChangeLessonFormData } from 'features.lesson.change';

const TOOLTIP_OPEN_DELAY_MS = 1000;

const iconButtonClass =
  'text-text-secondary hover:bg-background-subtle hover:text-text-primary h-7 w-7 min-w-7 rounded-lg p-0';

type DayLessonRowProps = {
  lesson: ScheduleLessonRow;
  /** Показывать блок действий: «Начать занятие» и (для препода) иконки. По умолчанию false */
  showActions?: boolean;
  /** Синяя рамка «предстоящее / текущее» — только у ближайшего к моменту просмотра занятия в списке */
  isNearestLesson?: boolean;
  /**
   * `list` — строки с разделителем;
   * `card` — отдельная карточка
   */
  variant?: 'list' | 'card';
  /**
   * Фон карточки: `elevated` — белая на серой странице (главная, большое расписание);
   * `muted` — серая на белой модалке
   */
  appearance?: 'elevated' | 'muted';
  /** Календарный день списка — для расчёта окончания слота, если нет `lesson.startAt` */
  lessonDay?: Date;
  onReschedule?: (lesson: ScheduleLessonRow) => void;
  onSaveLesson?: (lesson: ScheduleLessonRow, data: ChangeLessonFormData) => void;
};

export const DayLessonRow = ({
  lesson,
  showActions = false,
  isNearestLesson = false,
  variant = 'list',
  appearance = 'elevated',
  lessonDay,
  onReschedule,
  onSaveLesson,
}: DayLessonRowProps) => {
  const { t } = useTranslation('calendar');
  const { ref: rowRef, isInView } = useInView<HTMLDivElement>();
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const canCancelLesson = lesson.schedulerMeta != null && lesson.classroomId != null;
  const { setCancelModalOpen, cancelLessonModal } = useCancelLessonModal(lesson);
  const { setChangeModalOpen, changeLessonModal } = useChangeLessonModal(lesson, {
    onSaveLesson,
  });
  const { classroomName, avatarUserId, subjectName } = useLessonClassroomPresentation({
    classroomId: lesson.classroomId,
    fallbackClassroomName: lesson.studentName,
    fallbackAvatarUserId: lesson.studentId,
    enabled: isInView,
  });
  const showTutorActions =
    isTutor && showActions && (onReschedule != null || onSaveLesson != null || canCancelLesson);

  const title = lesson.subject.trim();
  const subjectLabel =
    subjectName != null && subjectName.trim().toLowerCase() !== title.toLowerCase()
      ? subjectName.trim()
      : null;

  const scheduledEndsAt = useMemo(
    () => getScheduleLessonEndAt(lesson, lessonDay) ?? undefined,
    [lesson, lessonDay],
  );
  const scheduledStartAt = useMemo(
    () => getScheduleLessonStartAt(lesson, lessonDay) ?? undefined,
    [lesson, lessonDay],
  );
  const durationLabel =
    scheduledStartAt != null && scheduledEndsAt != null
      ? formatLessonDuration(scheduledStartAt, scheduledEndsAt, t)
      : null;
  const isPast =
    !isNearestLesson && scheduledEndsAt != null && scheduledEndsAt.getTime() < Date.now();

  return (
    <div
      ref={rowRef}
      className={cn(
        'relative flex shrink-0 flex-col gap-1.5 transition-opacity duration-200',
        isPast && 'opacity-60 hover:opacity-90',
        variant === 'card'
          ? cn(
              'rounded-2xl border-2 p-3',
              appearance === 'muted'
                ? 'bg-background-page'
                : 'bg-background-surface shadow-[0px_2px_8px_0px_rgba(0,0,0,0.06)]',
              isNearestLesson ? 'border-border-focus' : 'border-transparent',
            )
          : cn(
              'px-3 py-2.5',
              isNearestLesson
                ? 'border-border-focus rounded-2xl border-2'
                : 'border-border-default border-b last:border-b-0',
            ),
      )}
    >
      <div className="flex min-w-0 flex-row items-start gap-3">
        <div className="flex w-14 shrink-0 flex-col gap-1 pt-0.5">
          <span className="text-text-primary text-m-base leading-none font-medium tabular-nums">
            {lesson.startTime}
          </span>
          <span className="text-text-secondary text-s-base leading-none tabular-nums">
            {lesson.endTime}
          </span>
          {durationLabel != null ? (
            <span className="text-text-disabled text-xs-base mt-0.5 leading-none tabular-nums">
              {durationLabel}
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-w-0 items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {subjectLabel != null ? (
                <span className="text-text-secondary text-xs-base truncate leading-tight font-medium">
                  {subjectLabel}
                </span>
              ) : null}
              <UserProfile
                className="w-full max-w-full! min-w-0"
                userId={avatarUserId ?? lesson.studentId}
                text={classroomName}
                size="s"
              />
            </div>
            {showTutorActions ? (
              <div
                className="flex shrink-0 flex-row gap-0.5"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                {onReschedule != null ? (
                  <Tooltip delayDuration={TOOLTIP_OPEN_DELAY_MS}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="none"
                        size="s"
                        className={iconButtonClass}
                        aria-label={t('reschedule_lesson')}
                        onClick={() => onReschedule(lesson)}
                        data-umami-event="schedule-lesson-reschedule"
                      >
                        <CornerUpRight className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t('reschedule_lesson')}</TooltipContent>
                  </Tooltip>
                ) : null}
                {onSaveLesson != null ? (
                  <Tooltip delayDuration={TOOLTIP_OPEN_DELAY_MS}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="none"
                        size="s"
                        className={iconButtonClass}
                        aria-label={t('edit_lesson')}
                        onClick={() => setChangeModalOpen(true)}
                        data-umami-event="schedule-lesson-edit"
                      >
                        <Edit05 className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t('edit_lesson')}</TooltipContent>
                  </Tooltip>
                ) : null}
                {canCancelLesson ? (
                  <Tooltip delayDuration={TOOLTIP_OPEN_DELAY_MS}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="none"
                        size="s"
                        className={iconButtonClass}
                        aria-label={t('cancel_lesson')}
                        onClick={() => setCancelModalOpen(true)}
                        data-umami-event="schedule-lesson-cancel-init"
                      >
                        <Trash className="fill-icon-secondary h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t('cancel_lesson')}</TooltipContent>
                  </Tooltip>
                ) : null}
              </div>
            ) : null}
          </div>

          <LessonCopy
            classroomId={lesson.classroomId}
            instanceKind={lesson.schedulerMeta?.instanceKind}
            eventInstanceId={lesson.schedulerMeta?.eventInstanceId}
            repetitionModeId={lesson.schedulerMeta?.repetitionModeId}
            instanceIndex={lesson.schedulerMeta?.instanceIndex}
            fallbackTitle={title}
            fallbackDescription={lesson.description}
            enabled={isInView}
          />
        </div>
      </div>

      {showActions && lesson.classroomId != null ? (
        <StartLessonButton
          classroomId={lesson.classroomId}
          scheduledAt={scheduledStartAt}
          scheduledEndsAt={scheduledEndsAt}
          className="text-text-link hover:bg-status-info-background h-8 w-full justify-center rounded-lg px-2 text-[12px]"
        />
      ) : null}

      {cancelLessonModal}
      {changeLessonModal}
    </div>
  );
};
