import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { MoreVert } from '@xipkg/icons';
import { useTranslation } from 'react-i18next';
import { getSovliumDesktop, isElectronShell } from 'common.platform';
import { cardMenuIconClass } from 'common.ui';
import type { ResolvedShortcut } from '../types';

export function ShortcutActionMenu({
  item,
  bindingIndex,
  bindingLabel,
  onAdd,
  onEdit,
  onRemove,
  onDisable,
  onReset,
  onSystemGlobal,
}: {
  item: ResolvedShortcut;
  bindingIndex: number | null;
  bindingLabel?: string;
  onAdd: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onDisable: () => void;
  onReset: () => void;
  onSystemGlobal: (enabled: boolean) => void;
}) {
  const { t } = useTranslation('shortcuts');
  if (!item.action.customizable) return null;

  const hasBindings = item.bindings.length > 0 && item.source !== 'disabled';
  const desktop = isElectronShell() && hasShortcutBridge();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="none"
          size="icon"
          className="hover:bg-background-subtle size-8 shrink-0 rounded-lg p-0"
          aria-label={t('menu.open')}
        >
          <MoreVert className={cardMenuIconClass} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end" className="z-100" data-shortcut-ignore="">
        <DropdownMenuItem onClick={onAdd}>{t('binding.add')}</DropdownMenuItem>
        {hasBindings && bindingIndex !== null ? (
          <>
            <DropdownMenuItem onClick={onEdit}>
              {t('binding.change')}
              {bindingLabel ? (
                <span className="text-text-secondary ml-auto pl-3 text-xs">{bindingLabel}</span>
              ) : null}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onRemove}>
              {t('binding.remove')}
              {bindingLabel ? (
                <span className="text-text-secondary ml-auto pl-3 text-xs">{bindingLabel}</span>
              ) : null}
            </DropdownMenuItem>
          </>
        ) : null}
        {hasBindings ? (
          <DropdownMenuItem onClick={onDisable}>{t('binding.disable')}</DropdownMenuItem>
        ) : null}
        {item.source !== 'default' ? (
          <DropdownMenuItem onClick={onReset}>{t('binding.reset')}</DropdownMenuItem>
        ) : null}
        {desktop && item.action.allowSystemGlobal ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={item.systemGlobal} onCheckedChange={onSystemGlobal}>
              <span className="flex flex-col">
                <span>{t('systemGlobal')}</span>
                <span className="text-text-secondary text-xs font-normal">
                  {t('systemGlobalHint')}
                </span>
              </span>
            </DropdownMenuCheckboxItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function hasShortcutBridge(): boolean {
  const desktop = getSovliumDesktop();
  return Boolean(desktop && 'shortcuts' in desktop && desktop.shortcuts);
}
