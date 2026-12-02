import { Button } from '@xipkg/button';
import { Add } from '@xipkg/icons';
import { useTranslation } from 'react-i18next';
import { detectPlatform } from '../binding';
import type { BindingCheck, ResolvedShortcut, ShortcutBinding } from '../types';
import { bindingParts, bindingText } from './format';
import { ShortcutActionMenu } from './ShortcutActionMenu';
import { ShortcutInlineRecorder } from './ShortcutInlineRecorder';
import { ShortcutKeycap } from './ShortcutKeycap';
import type { BindingEdit } from './mutations';

export function ShortcutActionRow({
  item,
  edit,
  draft,
  check,
  bindingIndex,
  onEdit,
  onAdd,
  onRemove,
  onDisable,
  onReset,
  onSystemGlobal,
  onFocusBinding,
  onConfirm,
  onCancel,
}: {
  item: ResolvedShortcut;
  edit: BindingEdit | null;
  draft: ShortcutBinding | null;
  check: BindingCheck | null;
  bindingIndex: number | null;
  onEdit: (index: number) => void;
  onAdd: () => void;
  onRemove: () => void;
  onDisable: () => void;
  onReset: () => void;
  onSystemGlobal: (enabled: boolean) => void;
  onFocusBinding: (index: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('shortcuts');
  const mac = detectPlatform() === 'macos';
  const editing = edit?.actionId === item.action.id;
  const disabled = item.source === 'disabled';
  const interactive = item.action.customizable;

  return (
    <div
      className={`hover:bg-background-subtle flex min-h-12 items-center gap-x-6 rounded-lg py-1.5 ${
        editing ? 'bg-background-subtle' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-text-primary truncate text-sm leading-5">
            {t(item.action.titleKey)}
          </span>
          {item.source === 'custom' ? (
            <span className="text-text-secondary shrink-0 text-xs">{t('source.custom')}</span>
          ) : null}
        </div>
        {item.action.descriptionKey ? (
          <p className="text-text-secondary text-xs leading-4">{t(item.action.descriptionKey)}</p>
        ) : null}
      </div>

      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
        {editing ? (
          <ShortcutInlineRecorder
            draft={draft}
            check={check}
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        ) : disabled || item.bindings.length === 0 ? (
          interactive ? (
            <button
              type="button"
              className={
                disabled
                  ? 'text-text-secondary rounded-lg px-2 py-1 text-sm line-through'
                  : 'text-text-link hover:text-text-primary rounded-lg px-2 py-1 text-sm underline decoration-dotted underline-offset-4'
              }
              onClick={onAdd}
            >
              {disabled ? t('source.disabled') : t('unassigned')}
            </button>
          ) : (
            <span className="text-text-secondary text-sm">{t('unassigned')}</span>
          )
        ) : (
          item.bindings.map((binding, index) => (
            <button
              key={`${item.action.id}-${index}`}
              type="button"
              className="hover:bg-background-subtle focus-visible:ring-border-strong inline-flex items-center gap-1 rounded-lg px-1 py-1 focus-visible:ring-2"
              aria-label={bindingText(binding, t, mac)}
              disabled={!interactive}
              onMouseEnter={() => onFocusBinding(index)}
              onFocus={() => onFocusBinding(index)}
              onClick={() => onEdit(index)}
            >
              {bindingParts(binding, t, mac).map((label, partIndex) => (
                <ShortcutKeycap key={`${label}-${partIndex}`} label={label} />
              ))}
            </button>
          ))
        )}
        {interactive && !editing && item.bindings.length > 0 && !disabled ? (
          <Button
            type="button"
            variant="none"
            size="icon"
            className="size-8 rounded-lg p-0"
            aria-label={t('binding.add')}
            onClick={onAdd}
          >
            <Add className="size-4" />
          </Button>
        ) : null}
        <ShortcutActionMenu
          item={item}
          bindingIndex={bindingIndex}
          bindingLabel={
            bindingIndex !== null && item.bindings[bindingIndex]
              ? bindingText(item.bindings[bindingIndex], t, mac)
              : undefined
          }
          onAdd={onAdd}
          onEdit={() => onEdit(bindingIndex ?? 0)}
          onRemove={onRemove}
          onDisable={onDisable}
          onReset={onReset}
          onSystemGlobal={onSystemGlobal}
        />
      </div>
    </div>
  );
}
