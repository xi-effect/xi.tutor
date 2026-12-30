import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Plus } from '@xipkg/icons';
import { EmptyMaterialsFull, PageEmptyState, pageEmptyIllustrationClass } from 'common.ui';

const createButtonClass =
  'text-text-on-accent !h-auto gap-2 rounded-[10px] px-5 py-3 text-base leading-5 font-medium';

export const HomeworkLoadingState = ({ isMobile = false }: { isMobile?: boolean }) => {
  const { t } = useTranslation('homework');

  if (isMobile) {
    return (
      <div
        className="flex flex-col gap-5 py-1 pr-5"
        role="status"
        aria-live="polite"
        aria-label={t('states.loading')}
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="bg-background-surface flex min-h-35 flex-col justify-between rounded-2xl p-5"
          >
            <div className="bg-background-subtle h-4 w-28 animate-pulse rounded" />
            <div className="flex items-center gap-2">
              <div className="bg-background-subtle size-8 shrink-0 animate-pulse rounded-full" />
              <div className="bg-background-subtle h-4 w-24 animate-pulse rounded" />
            </div>
            <div className="flex items-center gap-4">
              <div className="bg-background-subtle h-5 w-14 animate-pulse rounded" />
              <div className="bg-background-subtle h-6 w-24 animate-pulse rounded-lg" />
            </div>
            <div className="bg-background-subtle ml-auto h-8 w-28 animate-pulse rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex min-h-30 flex-col rounded-2xl p-4"
      role="status"
      aria-live="polite"
      aria-label={t('states.loading')}
    >
      <div className="flex w-full flex-row gap-8 pr-2">
        <div className="bg-background-subtle h-6 w-14 animate-pulse rounded-lg" />
        <div className="bg-background-subtle h-6 w-20 animate-pulse rounded-lg" />
        <div className="bg-background-subtle h-6 w-24 animate-pulse rounded-lg" />
        <div className="bg-background-subtle h-6 w-20 animate-pulse rounded-lg" />
        <div className="bg-background-subtle h-6 w-16 animate-pulse rounded-lg" />
      </div>
      <div className="mt-10 flex w-full flex-col gap-4">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="bg-background-subtle h-12 w-full animate-pulse rounded-lg" />
        ))}
      </div>
    </div>
  );
};

export const HomeworkErrorState = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation('homework');

  return (
    <div className="bg-background-surface flex max-w-lg flex-col items-start gap-3 rounded-2xl p-5">
      <p className="text-l-base text-text-primary m-0 font-medium">{t('states.errorTitle')}</p>
      <p className="text-s-base text-text-secondary m-0">{t('states.errorDescription')}</p>
      <Button
        type="button"
        variant="none"
        className="bg-background-page hover:bg-background-subtle text-text-primary h-8 rounded-lg px-4 text-sm font-medium"
        onClick={onRetry}
      >
        {t('states.retry')}
      </Button>
    </div>
  );
};

export const HomeworkFilteredEmpty = ({ onReset }: { onReset: () => void }) => {
  const { t } = useTranslation('homework');

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <div className="flex max-w-md flex-col gap-2">
        <p className="text-l-base text-text-primary m-0 font-semibold">{t('empty.searchTitle')}</p>
        <p className="text-s-base text-text-secondary m-0">{t('empty.searchDescription')}</p>
      </div>
      <Button
        type="button"
        variant="secondary"
        className="text-brand-80 h-auto rounded-xl px-5 py-3 text-base font-medium"
        onClick={onReset}
      >
        {t('filters.resetAll')}
      </Button>
    </div>
  );
};

type HomeworkSectionEmptyProps = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
};

export const HomeworkSectionEmpty = ({
  title,
  description,
  actionLabel,
  onAction,
}: HomeworkSectionEmptyProps) => {
  let actions: ReactNode;
  if (actionLabel && onAction) {
    actions = (
      <Button type="button" variant="primary" className={createButtonClass} onClick={onAction}>
        <Plus className="fill-text-on-accent size-4 shrink-0" />
        {actionLabel}
      </Button>
    );
  }

  return (
    <PageEmptyState
      title={title}
      description={description}
      actions={actions}
      illustration={<EmptyMaterialsFull className={pageEmptyIllustrationClass} />}
    />
  );
};
