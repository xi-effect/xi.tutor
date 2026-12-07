import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Add } from '@xipkg/icons';
import { ScrollArea } from '@xipkg/scrollarea';
import { EmptySchedule } from 'common.ui';
import { DayLessonFeed, findNearestLessonIndex } from 'modules.calendar';
import type { ChangeLessonFormData, ScheduleLessonRow } from 'modules.calendar';
import { cn } from '@xipkg/utils';
import { galleryShadowPadClass } from '../galleryShadowClass';

const SKELETON_COUNT = 4;

type AllLessonsProps = {
  lessons: ScheduleLessonRow[];
  /**
   * Календарный день списка (для расчёта окончания, если нет `startAt`).
   * Передавайте выбранную в расписании дату.
   */
  dayDate: Date;
  /** Пока true — рисуем скелетон-строки вместо пустого состояния */
  isLoading?: boolean;
  /** Панель действий (начать, иконки препода) на каждой карточке. По умолчанию true */
  showLessonActions?: boolean;
  /** Скелетон колонки иконок переноса/редактирования — только для репетитора */
  showTutorActions?: boolean;
  onReschedule?: (lesson: ScheduleLessonRow) => void;
  onSaveLesson?: (lesson: ScheduleLessonRow, data: ChangeLessonFormData) => void;
  /** Открыть модалку добавления занятия (кнопка в пустом состоянии) */
  onAddLesson?: () => void;
};

const scheduleEmptyActionButtonClass =
  'bg-background-page hover:bg-background-subtle text-xs-base-size flex h-8 items-center rounded-lg px-4 font-medium text-text-primary';

const LessonCardSkeleton = ({ showTutorActions = true }: { showTutorActions?: boolean }) => (
  <div className="bg-background-surface relative flex shrink-0 flex-row gap-3 rounded-2xl border-2 border-transparent p-3 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.06)]">
    <div className="flex w-14 shrink-0 flex-col gap-1.5">
      <div className="bg-background-subtle h-4 w-12 animate-pulse rounded" />
      <div className="bg-background-subtle h-3.5 w-10 animate-pulse rounded" />
      <div className="bg-background-subtle h-3 w-8 animate-pulse rounded" />
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="bg-background-subtle h-3 w-16 animate-pulse rounded" />
          <div className="flex items-center gap-1.5">
            <div className="bg-background-subtle size-6 shrink-0 animate-pulse rounded-full" />
            <div className="bg-background-subtle h-4 w-28 animate-pulse rounded" />
          </div>
        </div>
        {showTutorActions ? (
          <div className="flex shrink-0 gap-0.5">
            <div className="bg-background-subtle size-7 animate-pulse rounded-lg" />
            <div className="bg-background-subtle size-7 animate-pulse rounded-lg" />
            <div className="bg-background-subtle size-7 animate-pulse rounded-lg" />
          </div>
        ) : null}
      </div>
      <div className="bg-background-subtle h-4 w-[70%] animate-pulse rounded" />
      <div className="bg-background-subtle h-3 w-full animate-pulse rounded" />
      <div className="bg-background-subtle mt-0.5 h-8 w-full animate-pulse rounded-lg" />
    </div>
  </div>
);

export const AllLessons = ({
  lessons,
  dayDate,
  isLoading = false,
  showLessonActions = true,
  showTutorActions = true,
  onReschedule,
  onSaveLesson,
  onAddLesson,
}: AllLessonsProps) => {
  const { t } = useTranslation('main');
  const nearestIndex = useMemo(
    () => findNearestLessonIndex(lessons, new Date(), dayDate),
    [lessons, dayDate],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {isLoading ? (
        <div className={cn('mr-2 flex flex-col gap-3 pr-0', galleryShadowPadClass)}>
          {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <LessonCardSkeleton key={i} showTutorActions={showTutorActions} />
          ))}
        </div>
      ) : lessons.length === 0 ? (
        <div
          className={cn(
            'bg-background-surface mr-2 mb-3 flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-5 rounded-2xl px-4 py-8',
            'shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)]',
          )}
        >
          <EmptySchedule
            className="mb-4 h-auto w-full max-w-[220px] shrink-0 object-contain"
            aria-hidden
          />
          <div className="flex max-w-md flex-col gap-2 text-center">
            <p className="text-m-base text-text-primary font-semibold">
              {onAddLesson ? t('lessons.emptyTitle') : t('lessons.emptyStudentTitle')}
            </p>
            <p className="text-s-base text-text-secondary dark:text-text-muted">
              {onAddLesson
                ? t('lessons.emptyTutorDescription')
                : t('lessons.emptyStudentDescription')}
            </p>
          </div>
          {onAddLesson ? (
            <Button
              type="button"
              variant="none"
              className={scheduleEmptyActionButtonClass}
              onClick={onAddLesson}
              data-umami-event="schedule-empty-add-lesson"
              id="schedule-empty-add-lesson"
            >
              {t('lessons.assignLesson')}
              <Add className="fill-icon-primary ml-1 size-4 shrink-0" />
            </Button>
          ) : null}
        </div>
      ) : (
        <ScrollArea className="h-auto max-h-full min-h-0 w-full">
          <div className={cn('mr-2 flex flex-col gap-3 pr-0 pb-2', galleryShadowPadClass)}>
            <DayLessonFeed
              lessons={lessons}
              dayDate={dayDate}
              variant="card"
              nearestIndex={nearestIndex}
              showActions={showLessonActions}
              onReschedule={onReschedule}
              onSaveLesson={onSaveLesson}
            />
          </div>
        </ScrollArea>
      )}
    </div>
  );
};
