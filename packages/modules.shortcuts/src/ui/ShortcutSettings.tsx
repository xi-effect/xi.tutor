import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { Close, Filter, Search } from '@xipkg/icons';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { Toggle } from '@xipkg/toggle';
import {
  ConfirmDialog,
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
} from 'common.ui';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { trackShortcutBindingEvent, trackShortcutSettingsOpened } from '../analytics';
import { checkBinding } from '../conflict';
import { isElectronShell } from 'common.platform';
import { detectPlatform } from '../binding';
import { shortcutActions } from '../catalog';
import { conflictsForBinding } from '../resolve';
import { getShortcutSettings, setShortcutCapture, updateShortcutSettings } from '../runtime';
import { bindingText, chordToBinding } from './format';
import {
  applyBindingEdit,
  disableBindings,
  removeBinding,
  resetAction,
  setSystemGlobal,
  type BindingEdit,
} from './mutations';
import { ShortcutActionRow } from './ShortcutActionRow';
import { ShortcutConflictDialog } from './ShortcutConflictDialog';
import { useShortcutSettings } from '../react/hooks';
import type { ResolvedShortcut, ShortcutBinding, ShortcutConflict } from '../types';

const CATEGORY_ORDER = ['board', 'call', 'annotation', 'remoteControl', 'app'];
const BOARD_GROUPS = ['tools', 'objects', 'clipboard', 'history', 'camera', 'navigation'] as const;

function boardGroup(actionId: string): (typeof BOARD_GROUPS)[number] {
  if (actionId.startsWith('board.tool.')) return 'tools';
  if (actionId.startsWith('board.selection.')) return 'objects';
  if (actionId.startsWith('board.clipboard.')) return 'clipboard';
  if (actionId.startsWith('board.history.')) return 'history';
  if (actionId.startsWith('board.viewport.')) return 'camera';
  return 'navigation';
}

export function ShortcutSettings() {
  const { t } = useTranslation('shortcuts');
  const { resolved, settings, saveStatus } = useShortcutSettings();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [changedOnly, setChangedOnly] = useState(false);
  const [unboundOnly, setUnboundOnly] = useState(false);
  const [edit, setEdit] = useState<BindingEdit | null>(null);
  const [draft, setDraft] = useState<ShortcutBinding | null>(null);
  const [focusIndex, setFocusIndex] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<{
    edit: BindingEdit;
    binding: ShortcutBinding;
    conflicts: ShortcutConflict[];
  } | null>(null);
  const [confirm, setConfirm] = useState<'all' | string | null>(null);

  useEffect(() => {
    trackShortcutSettingsOpened();
  }, []);

  useEffect(() => {
    if (!edit) {
      setShortcutCapture(null);
      return;
    }
    setDraft(null);
    const armed = { current: false };
    const arm = () => {
      armed.current = true;
    };
    const timer = window.setTimeout(arm, 200);
    window.addEventListener('pointerup', arm, true);
    setShortcutCapture((event, chord) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-shortcut-ignore]')) return;
      if (!armed.current && event.type.startsWith('mouse')) return;
      if (event.type === 'keyup' || event.type === 'mouseup') return;
      if (chord.inputs.length === 0) return;
      setDraft(chordToBinding(chord));
    });
    const onOutside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-shortcut-editing], [data-shortcut-ignore], [role="menu"]')) return;
      setEdit(null);
      setDraft(null);
    };
    document.addEventListener('pointerdown', onOutside, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerup', arm, true);
      document.removeEventListener('pointerdown', onOutside, true);
      setShortcutCapture(null);
    };
  }, [edit]);

  const desktop = isElectronShell();
  const categories = useMemo(() => {
    const present = new Set(shortcutActions.map((action) => action.category));
    return CATEGORY_ORDER.filter(
      (item) => present.has(item) && (desktop || item !== 'remoteControl'),
    );
  }, [desktop]);
  const shownCategory = !desktop && category === 'remoteControl' ? 'all' : category;

  const visible = resolved.filter(
    (item) =>
      (desktop || item.action.category !== 'remoteControl') &&
      matches(item, { category: shownCategory, changedOnly, unboundOnly, query, t }),
  );
  const activeFilters = Number(changedOnly) + Number(unboundOnly);

  const confirmEdit = () => {
    if (!edit || !draft) return;
    const restriction = checkBinding(draft, detectPlatform());
    if (restriction.restriction === 'blocked') return;
    const conflicts = conflictsForBinding({
      actionId: edit.actionId,
      binding: draft,
      settings: getShortcutSettings(),
      platform: detectPlatform(),
    });
    if (conflicts.length > 0) {
      trackShortcutBindingEvent(
        'SHORTCUT_CONFLICT_DETECTED',
        shortcutActions.find((item) => item.id === edit.actionId),
        { conflict_type: conflicts[0]?.kind },
      );
      setPending({ edit, binding: draft, conflicts });
      setEdit(null);
      return;
    }
    applyBindingEdit(edit, draft, []);
    setEdit(null);
    setDraft(null);
  };

  const groups = groupVisible(visible);
  const stickySlot = useShortcutStickySlot();
  const controls = (
    <div className="flex flex-col gap-4">
      <p className="text-text-secondary text-sm leading-5">{t('description')}</p>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="text-text-primary text-sm">{t('enabled')}</span>
          {!settings.enabled ? (
            <p className="text-text-secondary text-xs leading-4">{t('enabledOff')}</p>
          ) : null}
        </div>
        <Toggle
          checked={settings.enabled}
          size="s"
          onCheckedChange={(checked) => {
            updateShortcutSettings((document) => ({
              ...document,
              enabled: checked,
              updatedAt: Date.now(),
            }));
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <div className="border-border-control bg-background-surface focus-within:border-border-focus flex h-[33px] min-w-0 flex-1 items-center gap-2 rounded-full border px-3">
          <Search className="fill-icon-secondary size-4 shrink-0" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className="text-s-base text-text-primary placeholder:text-text-secondary min-w-0 flex-1 bg-transparent leading-5 font-medium outline-none"
          />
          {query ? (
            <button
              type="button"
              aria-label={t('searchClear')}
              className="text-icon-secondary shrink-0"
              onClick={() => setQuery('')}
            >
              <Close className="fill-icon-secondary size-4" />
            </button>
          ) : null}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="none"
              size="icon"
              className={cn(
                'relative size-10 shrink-0 rounded-full',
                activeFilters > 0 && 'bg-background-subtle',
              )}
              aria-label={t('filters.button')}
            >
              <Filter className="size-5" />
              {activeFilters > 0 ? (
                <span className="bg-action-primary-background-default text-action-primary-text absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none">
                  {activeFilters}
                </span>
              ) : null}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-100">
            <DropdownMenuCheckboxItem checked={changedOnly} onCheckedChange={setChangedOnly}>
              {t('filters.changed')}
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={unboundOnly} onCheckedChange={setUnboundOnly}>
              {t('filters.unbound')}
            </DropdownMenuCheckboxItem>
            {activeFilters > 0 ? (
              <DropdownMenuItem
                onClick={() => {
                  setChangedOnly(false);
                  setUnboundOnly(false);
                }}
              >
                {t('filters.clear')}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          type="button"
          variant="none"
          size="s"
          className="h-[33px] shrink-0 rounded-full px-3"
          onClick={() => setConfirm('all')}
        >
          {t('reset.category')}
        </Button>
      </div>

      <div className="max-w-full overflow-x-auto">
        <SwitcherAnimate
          tabs={[
            { id: 'all', label: t('categories.tabs.all') },
            ...categories.map((item) => ({ id: item, label: t(`categories.tabs.${item}`) })),
          ]}
          activeTab={shownCategory}
          onChange={setCategory}
          className={pageSwitcherTrackClass}
          tabClassName={pageSwitcherTabClass}
          indicatorClassName={pageSwitcherIndicatorClass}
        />
      </div>

      {saveStatus === 'saving' || saveStatus === 'error' ? (
        <p
          className={
            saveStatus === 'error' ? 'text-text-danger text-xs' : 'text-text-secondary text-xs'
          }
        >
          {saveStatus === 'error' ? t('save.error') : t('save.saving')}
        </p>
      ) : null}
    </div>
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      {stickySlot ? createPortal(controls, stickySlot) : controls}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <p className="text-text-primary text-sm">{t('empty.title')}</p>
          <p className="text-text-secondary text-sm">{t('empty.description')}</p>
          <Button
            type="button"
            variant="none"
            size="s"
            onClick={() => {
              setQuery('');
              setChangedOnly(false);
              setUnboundOnly(false);
              setCategory('all');
            }}
          >
            {t('empty.clear')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.category} className="min-w-0">
              <div className="mb-1 flex items-center justify-between gap-3">
                <h2 className="text-text-primary text-base font-medium">
                  {t(`categories.${group.category}`)}
                </h2>
                {group.changed ? (
                  <Button
                    type="button"
                    variant="none"
                    size="s"
                    onClick={() => setConfirm(group.category)}
                  >
                    {t('reset.category')}
                  </Button>
                ) : null}
              </div>
              {group.blocks.map((block) => (
                <div key={block.id}>
                  {block.group ? (
                    <p className="text-text-secondary pt-3 pb-1 text-xs font-medium">
                      {t(`groups.${block.group}`)}
                    </p>
                  ) : null}
                  <div className="flex flex-col">
                    {block.items.map((item) => (
                      <ShortcutActionRow
                        key={item.action.id}
                        item={item}
                        edit={edit?.actionId === item.action.id ? edit : null}
                        draft={edit?.actionId === item.action.id ? draft : null}
                        check={
                          edit?.actionId === item.action.id && draft
                            ? checkBinding(draft, detectPlatform())
                            : null
                        }
                        bindingIndex={
                          focusIndex[item.action.id] ?? (item.bindings.length ? 0 : null)
                        }
                        onFocusBinding={(index) =>
                          setFocusIndex((current) => ({ ...current, [item.action.id]: index }))
                        }
                        onEdit={(index) => {
                          setFocusIndex((current) => ({ ...current, [item.action.id]: index }));
                          setEdit({ actionId: item.action.id, mode: 'replace', index });
                        }}
                        onAdd={() =>
                          setEdit({
                            actionId: item.action.id,
                            mode: 'add',
                            index: item.bindings.length,
                          })
                        }
                        onRemove={() => removeBinding(item, focusIndex[item.action.id] ?? 0)}
                        onDisable={() => disableBindings(item)}
                        onReset={() => resetAction(item)}
                        onSystemGlobal={(enabled) => setSystemGlobal(item, enabled)}
                        onConfirm={confirmEdit}
                        onCancel={() => {
                          setEdit(null);
                          setDraft(null);
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      <ShortcutConflictDialog
        conflicts={pending?.conflicts ?? []}
        onChooseAnother={() => {
          const next = pending?.edit ?? null;
          setPending(null);
          setEdit(next);
          setDraft(pending?.binding ?? null);
        }}
        onReassign={() => {
          if (!pending) return;
          applyBindingEdit(pending.edit, pending.binding, pending.conflicts);
          setPending(null);
          setDraft(null);
        }}
      />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={t(confirm === 'all' ? 'reset.confirmTitle' : 'reset.categoryTitle')}
        description={t(
          confirm === 'all' ? 'reset.confirmDescription' : 'reset.categoryDescription',
        )}
        confirmLabel={t('reset.confirm')}
        cancelLabel={t('recorder.cancel')}
        confirmVariant="error"
        onConfirm={() => {
          const now = Date.now();
          if (confirm === 'all') {
            updateShortcutSettings((document) => ({
              ...document,
              enabled: true,
              overrides: [],
              updatedAt: now,
            }));
            trackShortcutBindingEvent('SHORTCUT_SETTINGS_RESET', undefined);
          } else if (confirm) {
            const ids = new Set(
              shortcutActions
                .filter((action) => action.category === confirm)
                .map((action) => action.id),
            );
            updateShortcutSettings((document) => ({
              ...document,
              updatedAt: now,
              overrides: document.overrides.filter((item) => !ids.has(item.actionId)),
            }));
          }
          setConfirm(null);
        }}
      />
    </div>
  );
}

function matches(
  item: ResolvedShortcut,
  filter: {
    category: string;
    changedOnly: boolean;
    unboundOnly: boolean;
    query: string;
    t: (key: string) => string;
  },
): boolean {
  if (filter.category !== 'all' && item.action.category !== filter.category) return false;
  if (filter.changedOnly && item.source === 'default') return false;
  if (filter.unboundOnly && item.bindings.length > 0 && item.source !== 'disabled') return false;
  const needle = filter.query.trim().toLowerCase();
  if (!needle) return true;
  const mac = bindingText(item.bindings[0] ?? { modifiers: [], inputs: [] }, filter.t, true);
  const windows = item.bindings.map((binding) => bindingText(binding, filter.t, false)).join(' ');
  const named = item.bindings.map((binding) => bindingText(binding, filter.t)).join(' ');
  const blob =
    `${filter.t(item.action.titleKey)} ${filter.t(`categories.${item.action.category}`)} ${named} ${windows} ${mac}`.toLowerCase();
  return blob.includes(needle);
}

function groupVisible(items: ResolvedShortcut[]) {
  const categories = [...new Set(items.map((item) => item.action.category))].sort(
    (left, right) => CATEGORY_ORDER.indexOf(left) - CATEGORY_ORDER.indexOf(right),
  );
  return categories.map((name) => {
    const inCategory = items.filter((item) => item.action.category === name);
    const blocks =
      name === 'board'
        ? BOARD_GROUPS.flatMap((group) => {
            const grouped = inCategory.filter((item) => boardGroup(item.action.id) === group);
            return grouped.length > 0 ? [{ id: group, group, items: grouped }] : [];
          })
        : [{ id: name, group: null as string | null, items: inCategory }];
    return {
      category: name,
      changed: inCategory.some((item) => item.source !== 'default'),
      blocks,
    };
  });
}

function useShortcutStickySlot(): HTMLElement | null {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setNode(document.getElementById('settings-shortcuts-sticky'));
  }, []);
  return node;
}
