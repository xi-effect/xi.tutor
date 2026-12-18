import { useMemo, useState } from 'react';
import { Check, Plus, Search, Settings } from '@xipkg/icons';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { cn } from '@xipkg/utils';
import { TAG_ASSIGN_MAX_COUNT, type TagSchema } from 'common.api';
import { filterGenericTags } from 'common.services';
import { TagChips, TagDot } from 'common.ui';
import { useTranslation } from 'react-i18next';
import type { PersonalTagCreateResult } from '../model/types';
import { PersonalTagFormModal } from './PersonalTagFormModal';

type PersonalTagFieldProps = {
  tags: TagSchema[];
  tagIds: number[];
  onChange: (tagIds: number[]) => void;
  onCreate: (name: string, color: TagSchema['color']) => Promise<PersonalTagCreateResult>;
};

export const PersonalTagField = ({ tags, tagIds, onChange, onCreate }: PersonalTagFieldProps) => {
  const { t } = useTranslation('mathBank');
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = useMemo(() => tags.filter((tag) => tagIds.includes(tag.id)), [tagIds, tags]);
  const visible = useMemo(() => filterGenericTags(tags, search.trim()), [search, tags]);

  const toggle = (id: number) => {
    if (tagIds.includes(id)) {
      onChange(tagIds.filter((item) => item !== id));
      return;
    }
    if (tagIds.length >= TAG_ASSIGN_MAX_COUNT) {
      return;
    }
    onChange([...tagIds, id]);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {selected.length > 0 ? <TagChips tags={selected} /> : null}
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) {
              setSearch('');
            }
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="text-s-base text-text-link hover:bg-status-info-background inline-flex h-8 items-center gap-1 rounded-lg px-2 font-medium"
            >
              <Plus className="fill-icon-brand size-4" />
              {t('personal.tags.add')}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="border-border-default bg-background-surface z-50 flex w-80 flex-col rounded-3xl border p-4 shadow-[0px_4px_16px_rgba(0,0,0,0.08)]"
          >
            <p className="text-text-primary pb-3 text-lg leading-7 font-semibold">
              {t('personal.tags.title')}
            </p>
            <div className="border-border-control mb-3 flex h-9 items-center gap-1 rounded-xl border px-2">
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
                  const checked = tagIds.includes(tag.id);
                  const disabled = !checked && tagIds.length >= TAG_ASSIGN_MAX_COUNT;
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={checked}
                      disabled={disabled}
                      className="hover:bg-background-subtle flex h-10 items-center gap-3 rounded-lg px-1 text-left disabled:opacity-50"
                      onClick={() => toggle(tag.id)}
                    >
                      <TagDot color={tag.color} />
                      <span className="text-text-primary min-w-0 flex-1 truncate text-sm">
                        {tag.name}
                      </span>
                      <span
                        className={cn(
                          'flex size-6 items-center justify-center rounded-md border',
                          checked
                            ? 'border-border-focus bg-action-primary-background-default'
                            : 'border-border-control',
                        )}
                      >
                        {checked ? <Check className="fill-background-surface size-3.5" /> : null}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="border-border-default mt-3 border-t pt-3">
              <button
                type="button"
                className="text-text-link hover:bg-status-info-background flex h-10 w-full items-center gap-2 rounded-lg px-1 text-sm font-medium"
                onClick={() => {
                  setOpen(false);
                  setCreateOpen(true);
                }}
              >
                <Settings className="fill-icon-brand size-4" />
                {t('personal.tags.create')}
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <PersonalTagFormModal
        open={createOpen}
        tags={tags}
        onOpenChange={setCreateOpen}
        onCreate={async (name, color) => {
          const result = await onCreate(name, color);
          if (result.ok && !tagIds.includes(result.id) && tagIds.length < TAG_ASSIGN_MAX_COUNT) {
            onChange([...tagIds, result.id]);
          }
          return result;
        }}
      />
    </div>
  );
};
