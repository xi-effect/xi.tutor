import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Plus } from '@xipkg/icons';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import type { BankSubject, MathBankCatalogItem, MathBankExamIndexItem } from 'features.bank';
import type { TagSchema } from 'common.api';
import {
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
} from 'common.ui';
import { hasActivePersonalFilters } from '../personal/model/filter';
import type { PersonalTaskFilters } from '../personal/model/types';
import { PersonalTagsFilter } from '../personal/ui/PersonalTagsFilter';
import type { MathBankFiltersT } from '../types';
import { FavoritesFilter } from './FavoritesFilter';
import { MathBankDisclaimer } from './MathBankDisclaimer';
import { MathBankSearchField } from './MathBankSearchField';
import { MathBankToolbar } from './MathBankToolbar';

export type BankSection = 'mine' | 'ready';

type HeaderProps = {
  section: BankSection;
  onSectionChange: (section: BankSection) => void;
  onCreateTask: () => void;
  subject: BankSubject;
  filters: MathBankFiltersT;
  catalog: MathBankCatalogItem[];
  examIndex: MathBankExamIndexItem[];
  isCatalogLoading?: boolean;
  onSubjectChange: (subject: BankSubject) => void;
  onFiltersChange: (filters: MathBankFiltersT) => void;
  onResetFilters: () => void;
  personalFilters: PersonalTaskFilters;
  personalTags: TagSchema[];
  onPersonalFiltersChange: (filters: PersonalTaskFilters) => void;
  onResetPersonalFilters: () => void;
};

const isBankSection = (value: string): value is BankSection =>
  value === 'mine' || value === 'ready';

export const Header = ({
  section,
  onSectionChange,
  onCreateTask,
  subject,
  filters,
  catalog,
  examIndex,
  isCatalogLoading,
  onSubjectChange,
  onFiltersChange,
  onResetFilters,
  personalFilters,
  personalTags,
  onPersonalFiltersChange,
  onResetPersonalFilters,
}: HeaderProps) => {
  const { t } = useTranslation('mathBank');
  const tabs = useMemo(
    () => [
      { id: 'mine', label: t('sections.mine') },
      { id: 'ready', label: t('sections.ready') },
    ],
    [t],
  );
  const personalActive = hasActivePersonalFilters(personalFilters);

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="inline-flex w-full flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="flex min-w-0 items-baseline gap-1.5 pb-2">
            <h1 className="font-playfair text-text-primary text-2xl leading-none font-medium sm:text-4xl">
              {t('title')}
            </h1>
            <MathBankDisclaimer className="translate-y-[-0.12em]" />
          </div>
          <SwitcherAnimate
            tabs={tabs}
            activeTab={section}
            onChange={(next) => {
              if (isBankSection(next)) {
                onSectionChange(next);
              }
            }}
            className={pageSwitcherTrackClass}
            tabClassName={pageSwitcherTabClass}
            indicatorClassName={pageSwitcherIndicatorClass}
          />
        </div>
        {section === 'mine' ? (
          <Button
            type="button"
            variant="primary"
            className="text-text-on-accent !h-auto gap-2 rounded-[10px] px-5 py-3 text-base leading-5 font-medium"
            onClick={onCreateTask}
          >
            <Plus className="fill-text-on-accent size-4 shrink-0" />
            {t('personal.create')}
          </Button>
        ) : null}
      </div>

      {section === 'mine' ? (
        <div className="flex w-full flex-wrap items-center gap-3">
          <MathBankSearchField
            value={personalFilters.search}
            onChange={(search) => onPersonalFiltersChange({ ...personalFilters, search })}
            placeholder={t('personal.searchPlaceholder')}
          />
          <PersonalTagsFilter
            tags={personalTags}
            value={personalFilters.tagIds}
            onChange={(tagIds) => onPersonalFiltersChange({ ...personalFilters, tagIds })}
          />
          <FavoritesFilter
            selected={personalFilters.favoritesOnly}
            onChange={(favoritesOnly) =>
              onPersonalFiltersChange({ ...personalFilters, favoritesOnly })
            }
            umamiEvent="personal-bank-favorites-filter"
          />
          {personalActive ? (
            <Button
              type="button"
              variant="none"
              className="text-s-base text-text-link hover:bg-status-info-background hover:text-text-link h-auto rounded-lg px-2 py-1 font-medium"
              onClick={onResetPersonalFilters}
            >
              {t('filters.resetAll')}
            </Button>
          ) : null}
        </div>
      ) : (
        <MathBankToolbar
          subject={subject}
          filters={filters}
          catalog={catalog}
          examIndex={examIndex}
          isCatalogLoading={isCatalogLoading}
          onSubjectChange={onSubjectChange}
          onChange={onFiltersChange}
          onReset={onResetFilters}
          leading={
            <MathBankSearchField
              value={filters.search}
              onChange={(search) => onFiltersChange({ ...filters, search })}
              placeholder={t('search.placeholder')}
            />
          }
        />
      )}
    </div>
  );
};
