import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Plus } from '@xipkg/icons';
import type { HomeworkItem } from '../types';
import type { HomeworkActions } from './actions';
import { HomeworkCard } from './HomeworkCard';
import { HomeworkFilterBar } from './HomeworkFilterBar';
import { HomeworkFilteredEmpty, HomeworkSectionEmpty } from './HomeworkStates';

const createButtonClass =
  'text-text-on-accent !h-auto gap-2 rounded-[10px] px-4 py-2.5 text-sm leading-5 font-medium';

export const TemplatesSection = ({
  items,
  actions,
}: {
  items: HomeworkItem[];
  actions: HomeworkActions;
}) => {
  const { t } = useTranslation('homework');
  const [query, setQuery] = useState('');
  const templates = useMemo(
    () =>
      items
        .filter((item) => item.kind === 'template' && !item.archived)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    [items],
  );
  const normalizedQuery = query.trim().toLocaleLowerCase('ru');
  const visible = templates.filter((item) =>
    item.title.toLocaleLowerCase('ru').includes(normalizedQuery),
  );

  if (templates.length === 0) {
    return (
      <HomeworkSectionEmpty
        title={t('empty.templatesTitle')}
        description={t('empty.templatesDescription')}
        actionLabel={t('actions.createTemplate')}
        onAction={actions.createTemplate}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto">
      <HomeworkFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder={t('filters.searchTemplates')}
        trailing={
          <Button
            type="button"
            variant="primary"
            className={createButtonClass}
            onClick={actions.createTemplate}
            data-umami-event="homework-template-create"
          >
            <Plus className="fill-text-on-accent size-4 shrink-0" />
            {t('actions.createTemplate')}
          </Button>
        }
      />
      {visible.length === 0 ? (
        <HomeworkFilteredEmpty
          onReset={() => {
            setQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
          {visible.map((item) => (
            <HomeworkCard key={item.id} item={item} actions={actions} />
          ))}
        </div>
      )}
    </div>
  );
};
