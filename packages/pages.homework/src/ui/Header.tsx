import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { Button } from '@xipkg/button';
import { Plus } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import {
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
} from 'common.ui';
import type { HomeworkTab } from '../types';

type HeaderProps = {
  activeTab: HomeworkTab;
  reviewCount: number;
  onTabChange: (tabId: string) => void;
  onCreate: () => void;
};

export const Header = ({ activeTab, reviewCount, onTabChange, onCreate }: HeaderProps) => {
  const { t } = useTranslation('homework');

  const tabs = useMemo(
    () => [
      { id: 'all', label: t('tabs.all') },
      {
        id: 'review',
        label: reviewCount > 0 ? t('tabs.reviewCount', { count: reviewCount }) : t('tabs.review'),
      },
      { id: 'templates', label: t('tabs.templates') },
      { id: 'archive', label: t('tabs.archive') },
    ],
    [reviewCount, t],
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex min-w-0 flex-col items-start gap-4 lg:flex-row lg:items-center lg:gap-8">
        <h1 className="font-playfair text-text-primary shrink-0 pb-2 text-2xl font-medium whitespace-nowrap sm:text-4xl">
          {t('title')}
        </h1>
        <div className="w-full max-w-full overflow-x-auto">
          <SwitcherAnimate
            tabs={tabs}
            activeTab={activeTab}
            onChange={onTabChange}
            className={cn(pageSwitcherTrackClass, 'max-sm:!w-max')}
            tabClassName={cn(pageSwitcherTabClass, 'shrink-0 !px-3 sm:!px-4')}
            indicatorClassName={pageSwitcherIndicatorClass}
          />
        </div>
      </div>

      <div className="flex shrink-0 items-center">
        <Button
          type="button"
          variant="primary"
          className="text-text-on-accent !h-auto gap-2 rounded-[10px] px-5 py-3 text-base leading-5 font-medium"
          onClick={onCreate}
          data-umami-event="homework-create-open"
        >
          <Plus className="fill-text-on-accent size-4 shrink-0" />
          {t('create')}
        </Button>
      </div>
    </div>
  );
};
