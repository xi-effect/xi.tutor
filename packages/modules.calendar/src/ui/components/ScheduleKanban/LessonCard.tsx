import { memo, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@xipkg/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@xipkg/tooltip';
import { UserProfile } from '@xipkg/userprofile';
import { isCalendarEventInPast, timeToString } from '../../../utils';
import { formatLessonDuration } from '../../../utils/formatLessonDuration';
import { CARD_MIN_WIDTH, CARD_MAX_WIDTH } from '../../../hooks/useKanbanColumns';
import type { ICalendarEvent } from '../../types';
import { useLessonClassroomPresentation } from '../../../hooks/useLessonClassroomPresentation';
import { useInView } from '../../../hooks/useInView';
import { LessonCopy } from '../LessonCopy/LessonCopy';

/** Строка «кабинет»: аватар как в `UserProfile`, подпись с `truncate` и Tooltip только при обрезке. */
function LessonCardClassroomLine({
  classroomName,
  userId,
}: {
  classroomName: string;
  userId: number;
}) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useLayoutEffect(() => {
    const el = labelRef.current;
    if (!el) return;

    const update = () => {
      setIsTruncated(el.scrollWidth > el.clientWidth + 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [classroomName]);

  return (
    <div className="flex w-full min-w-0 items-center gap-1.5">
      <UserProfile
        className="min-w-0 shrink-0"
        size="s"
        userId={userId}
        text={classroomName}
        withOutText
      />
      <Tooltip {...(!isTruncated ? { open: false } : {})}>
        <TooltipTrigger asChild>
          <span
            ref={labelRef}
            className="text-s-base text-text-primary min-w-0 flex-1 truncate text-left leading-tight font-medium"
          >
            {classroomName}
          </span>
        </TooltipTrigger>
        <TooltipContent align="start" side="top" className="max-w-sm font-normal wrap-break-word">
          {classroomName}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

type LessonCardProps = {
  event: ICalendarEvent;
  isPast?: boolean;
  /** День колонки — сегодня (рамка brand-20 потолще) */
  isToday?: boolean;
  /** Ближайшее / текущее занятие (рамка brand-80 потолще) */
  isNearestLesson?: boolean;
  /** На всю ширину контейнера (для мобильного списка по дням) */
  fullWidth?: boolean;
  /** Скрыть строки предмета и кабинета/участника (например, в расписании внутри одного кабинета) */
  hideClassroomAndSubject?: boolean;
  /** Открыть модалку с подробностями занятия */
  onClick?: () => void;
};

export const LessonCard = memo<LessonCardProps>(
  ({
    event,
    isPast,
    isToday,
    isNearestLesson,
    fullWidth,
    hideClassroomAndSubject = false,
    onClick,
  }) => {
    const { t } = useTranslation('calendar');
    const { ref: cardRef, isInView } = useInView<HTMLDivElement>();

    const startTime = event.isAllDay ? null : timeToString(new Date(event.start));
    const endTime = event.isAllDay ? null : timeToString(new Date(event.end));
    const durationLabel =
      startTime != null && endTime != null
        ? formatLessonDuration(new Date(event.start), new Date(event.end), t)
        : null;

    const teacherName = event.lessonInfo?.studentName ?? event.title;
    const teacherId = event.lessonInfo?.teacherId;
    const trimmedTitle = event.title.trim();
    const { classroomName, avatarUserId, subjectName } = useLessonClassroomPresentation({
      classroomId: event.lessonInfo?.classroomId,
      fallbackClassroomName: teacherName,
      fallbackAvatarUserId: teacherId,
      enabled: !hideClassroomAndSubject && isInView,
    });
    const subjectLabel =
      subjectName != null && subjectName.trim().toLowerCase() !== trimmedTitle.toLowerCase()
        ? subjectName.trim()
        : null;

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      if (!onClick) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick();
      }
    };

    const nearestBorder = isNearestLesson && !event.isCancelled;
    const todayBorder = isToday && !event.isCancelled && !nearestBorder;
    const isFaded = !isNearestLesson && (Boolean(isPast) || isCalendarEventInPast(event));

    return (
      <div
        ref={cardRef}
        className={cn(
          'relative flex w-full flex-col gap-2 rounded-2xl p-3 transition-[color,background-color,opacity,box-shadow] duration-200',
          nearestBorder
            ? 'border-border-focus bg-background-surface border-2 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.06)]'
            : todayBorder
              ? 'border-border-selected bg-background-surface border-2'
              : 'border-border-default bg-background-surface hover:border-border-strong border',
          event.type === 'rest' && 'bg-background-page dark:bg-background-subtle',
          onClick && 'cursor-pointer',
          isFaded && 'opacity-60 hover:opacity-90',
        )}
        style={
          fullWidth ? { width: '100%' } : { minWidth: CARD_MIN_WIDTH, maxWidth: CARD_MAX_WIDTH }
        }
        onClick={onClick}
        onKeyDown={handleKeyDown}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        {...(onClick ? { 'data-umami-event': 'schedule-lesson-open' } : {})}
      >
        {startTime != null && endTime != null ? (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-text-primary text-s-base leading-none font-semibold tabular-nums">
              {startTime}
              <span className="text-text-disabled mx-1 font-normal">–</span>
              {endTime}
            </span>
            {durationLabel != null ? (
              <span className="text-text-disabled text-xs-base shrink-0 leading-none tabular-nums">
                {durationLabel}
              </span>
            ) : null}
          </div>
        ) : null}

        {!hideClassroomAndSubject ? (
          <div className="flex min-w-0 flex-col gap-1">
            <LessonCardClassroomLine
              classroomName={classroomName}
              userId={avatarUserId ?? teacherId ?? 0}
            />
            {subjectLabel != null ? (
              <span className="text-text-secondary text-xs-base truncate leading-tight">
                {subjectLabel}
              </span>
            ) : null}
          </div>
        ) : null}

        <LessonCopy
          classroomId={event.lessonInfo?.classroomId}
          instanceKind={event.scheduler?.instanceKind}
          eventInstanceId={event.scheduler?.eventInstanceId}
          repetitionModeId={event.scheduler?.repetitionModeId}
          instanceIndex={event.scheduler?.instanceIndex}
          fallbackTitle={trimmedTitle}
          fallbackDescription={event.lessonInfo?.description}
          enabled={isInView}
        />
      </div>
    );
  },
);

LessonCard.displayName = 'LessonCard';
