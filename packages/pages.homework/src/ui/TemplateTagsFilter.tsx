import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Search } from '@xipkg/icons';
import { Checkbox } from '@xipkg/checkbox';
import {
  TAG_ASSIGN_MAX_COUNT,
  filterGenericTags,
  useGenericTags,
  type TagSchema,
} from 'common.services';
import { TagDot } from 'common.ui';

const popoverClass =
  'bg-background-surface text-text-primary z-50 flex w-[min(280px,calc(100vw-32px))] flex-col gap-3 overflow-hidden rounded-2xl border border-border-default p-4 shadow-[0px_4px_16px_rgba(0,0,0,0.08)] outline-none';

export const TemplateTagsFilter = ({
  value,
  onChange,
}: {
  value: number[];
  onChange: (tagIds: number[]) => void;
}) => {
  const { t } = useTranslation('homework');
  const { tags: catalog, isLoading } = useGenericTags();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<number[]>(value);
  const query = search.trim();

  useEffect(() => {
    if (!open) return;
    setDraft(value);
    setSearch('');
  }, [open, value]);

  const visible = useMemo(() => filterGenericTags(catalog, query), [catalog, query]);

  const toggle = (tag: TagSchema) => {
    setDraft((current) => {
      if (current.includes(tag.id)) return current.filter((id) => id !== tag.id);
      if (current.length >= TAG_ASSIGN_MAX_COUNT) return current;
      return [...current, tag.id];
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={
            'text-s-base box-border flex h-[33px] w-fit max-w-full shrink-0 cursor-pointer items-center gap-2 rounded-full border py-2 pr-3 pl-4 font-medium outline-none ' +
            (open || value.length > 0
              ? 'bg-status-info-background border-border-focus text-text-primary'
              : 'bg-background-surface border-border-control text-text-primary')
          }
        >
          <span className="truncate">
            {value.length > 0 ? t('filters.tagsCount', { count: value.length }) : t('filters.tags')}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className={popoverClass}>
        <div className="border-border-control flex h-9 w-full items-center gap-1 rounded-lg border px-2">
          <Search className="fill-icon-secondary size-4 shrink-0" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('tags.search')}
            className="text-s-base text-text-primary placeholder:text-text-secondary min-w-0 flex-1 bg-transparent leading-5 outline-none"
          />
        </div>
        <div className="flex max-h-52 w-full min-w-0 flex-col gap-2 overflow-y-auto">
          {catalog.length === 0 && !query ? (
            <p className="text-s-base text-text-secondary m-0 leading-5">
              {isLoading ? t('tags.loading') : t('tags.none')}
            </p>
          ) : visible.length === 0 ? (
            <p className="text-s-base text-text-secondary m-0 leading-5">
              {isLoading ? t('tags.loading') : t('tags.empty')}
            </p>
          ) : (
            visible.map((tag) => (
              <label key={tag.id} className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  size="s"
                  checked={draft.includes(tag.id)}
                  onCheckedChange={() => toggle(tag)}
                />
                <TagDot color={tag.color} />
                <span className="text-s-base text-text-primary min-w-0 flex-1 truncate">
                  {tag.name}
                </span>
              </label>
            ))
          )}
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            className="text-s-base text-text-secondary h-8 bg-transparent px-2 font-medium"
            onClick={() => setDraft([])}
          >
            {t('filters.reset')}
          </button>
          <button
            type="button"
            className="text-s-base text-text-link h-8 bg-transparent px-2 font-medium"
            onClick={() => {
              onChange(draft);
              setOpen(false);
            }}
          >
            {t('filters.apply')}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
