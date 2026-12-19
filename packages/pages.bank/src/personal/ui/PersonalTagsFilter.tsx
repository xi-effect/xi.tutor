import { useEffect, useMemo, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Check, Search } from '@xipkg/icons';
import { TAG_FILTER_MAX_COUNT, type TagSchema } from 'common.api';
import { filterGenericTags } from 'common.services';
import { TagDot } from 'common.ui';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { FilterChip } from '../../ui/FilterChip';

type PersonalTagsFilterProps = {
  tags: TagSchema[];
  value: number[];
  onChange: (tagIds: number[]) => void;
};

export const PersonalTagsFilter = ({ tags, value, onChange }: PersonalTagsFilterProps) => {
  const { t } = useTranslation('mathBank');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<number[]>(value);
  const visible = useMemo(() => filterGenericTags(tags, search.trim()), [search, tags]);

  useEffect(() => {
    if (open) {
      setDraft(value);
      setSearch('');
    }
  }, [open, value]);

  const toggle = (id: number) => {
    setDraft((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      if (current.length >= TAG_FILTER_MAX_COUNT) {
        return current;
      }
      return [...current, id];
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FilterChip open={open} selected={value.length > 0} umamiEvent="personal-bank-tags-filter">
          {value.length > 0
            ? t('personal.filters.tagsCount', { count: value.length })
            : t('personal.filters.tags')}
        </FilterChip>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="border-border-default bg-background-surface z-50 flex w-[280px] flex-col gap-3 rounded-2xl border p-4 shadow-[0px_4px_16px_rgba(0,0,0,0.08)]"
      >
        <div className="border-border-control flex h-9 items-center gap-1 rounded-xl border px-2">
          <Search className="fill-icon-secondary size-4 shrink-0" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('personal.tags.search')}
            className="text-s-base text-text-primary placeholder:text-text-secondary min-w-0 flex-1 bg-transparent outline-none"
          />
        </div>
        <div className="flex max-h-52 flex-col gap-1 overflow-y-auto">
          {visible.length === 0 ? (
            <p className="text-s-base text-text-secondary py-4 text-center">
              {tags.length === 0 ? t('personal.tags.none') : t('personal.tags.notFound')}
            </p>
          ) : (
            visible.map((tag) => {
              const selected = draft.includes(tag.id);
              const disabled = !selected && draft.length >= TAG_FILTER_MAX_COUNT;
              return (
                <button
                  key={tag.id}
                  type="button"
                  disabled={disabled}
                  className="hover:bg-background-subtle flex h-10 w-full cursor-pointer appearance-none items-center gap-3 rounded-lg border-0 bg-transparent px-1 text-left shadow-none disabled:opacity-50"
                  onClick={() => toggle(tag.id)}
                >
                  <TagDot color={tag.color} />
                  <span className="text-text-primary min-w-0 flex-1 truncate text-sm">
                    {tag.name}
                  </span>
                  <span
                    className={cn(
                      'flex size-6 items-center justify-center rounded-md border',
                      selected
                        ? 'border-border-focus bg-action-primary-background-default'
                        : 'border-border-control',
                    )}
                  >
                    {selected ? <Check className="fill-background-surface size-3.5" /> : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="text-s-base text-text-link cursor-pointer appearance-none rounded-lg border-0 bg-transparent px-3 py-2 font-medium shadow-none"
            onClick={() => setDraft([])}
          >
            {t('filters.reset')}
          </button>
          <button
            type="button"
            className="text-s-base bg-action-primary-background-default text-text-on-accent cursor-pointer appearance-none rounded-lg border-0 px-3 py-2 font-medium shadow-none"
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
