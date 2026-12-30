import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LibraryTagsUiProvider } from 'features.tags';
import type { HomeworkItem } from '../types';
import type { HomeworkActions } from './actions';
import { HomeworkCard } from './HomeworkCard';
import { HomeworkFilterBar } from './HomeworkFilterBar';
import { HomeworkFilteredEmpty, HomeworkSectionEmpty } from './HomeworkStates';
import { TemplateTagsFilter } from './TemplateTagsFilter';

export const TemplatesSection = ({
  items,
  actions,
}: {
  items: HomeworkItem[];
  actions: HomeworkActions;
}) => {
  const { t } = useTranslation('homework');
  const [query, setQuery] = useState('');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const templates = useMemo(
    () =>
      items
        .filter((item) => item.kind === 'template' && !item.archived)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    [items],
  );
  const normalizedQuery = query.trim().toLocaleLowerCase('ru');
  const visible = templates.filter((item) => {
    const matchesQuery = (item.title.trim() || t('draftTitle'))
      .toLocaleLowerCase('ru')
      .includes(normalizedQuery);
    const matchesTags =
      tagIds.length === 0 || tagIds.every((tagId) => (item.tagIds ?? []).includes(tagId));
    return matchesQuery && matchesTags;
  });

  if (templates.length === 0) {
    return (
      <HomeworkSectionEmpty
        title={t('empty.templatesTitle')}
        description={t('empty.templatesDescription')}
      />
    );
  }

  return (
    <LibraryTagsUiProvider>
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto">
        <HomeworkFilterBar
          query={query}
          onQueryChange={setQuery}
          placeholder={t('filters.searchTemplates')}
          afterSearch={<TemplateTagsFilter value={tagIds} onChange={setTagIds} />}
          extraActive={tagIds.length > 0}
          onExtraReset={() => setTagIds([])}
        />
        {visible.length === 0 ? (
          <HomeworkFilteredEmpty
            onReset={() => {
              setQuery('');
              setTagIds([]);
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
    </LibraryTagsUiProvider>
  );
};
