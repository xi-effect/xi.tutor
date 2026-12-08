import { memo } from 'react';
import { cn } from '@xipkg/utils';
import { CARD_MIN_WIDTH, CARD_MAX_WIDTH } from '../../../hooks/useKanbanColumns';

type LessonCardSkeletonProps = {
  /** День колонки — сегодня (рамка brand-20 потолще, как у LessonCard) */
  isToday?: boolean;
  /** На всю ширину контейнера (мобильный список) */
  fullWidth?: boolean;
};

export const LessonCardSkeleton = memo<LessonCardSkeletonProps>(({ isToday, fullWidth }) => {
  const bar = 'bg-background-subtle animate-pulse rounded-md';

  return (
    <div
      className={cn(
        'relative flex w-full flex-col gap-2 rounded-2xl border p-3',
        isToday
          ? 'border-border-selected bg-background-surface border-2'
          : 'border-border-default bg-background-surface border',
      )}
      style={fullWidth ? { width: '100%' } : { minWidth: CARD_MIN_WIDTH, maxWidth: CARD_MAX_WIDTH }}
      aria-hidden
    >
      <div className="flex items-center justify-between gap-2">
        <div className={cn(bar, 'h-4 w-24')} />
        <div className={cn(bar, 'h-3 w-8')} />
      </div>
      <div className="flex items-center gap-1.5">
        <div className={cn(bar, 'size-6 shrink-0 rounded-full')} />
        <div className={cn(bar, 'h-4 w-24')} />
      </div>
      <div className={cn(bar, 'h-3 w-16')} />
      <div className={cn(bar, 'h-4 w-[80%]')} />
      <div className={cn(bar, 'h-3 w-full')} />
    </div>
  );
});

LessonCardSkeleton.displayName = 'LessonCardSkeleton';
