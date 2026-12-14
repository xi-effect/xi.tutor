import { Button } from '@xipkg/button';
import { Check, Close } from '@xipkg/icons';
import { Tooltip, TooltipContent, TooltipTrigger } from '@xipkg/tooltip';
import { useTranslation } from 'react-i18next';
import type { BindingCheck, ShortcutBinding } from '../types';
import { ShortcutLabel } from './ShortcutLabel';

export function ShortcutInlineRecorder({
  draft,
  check,
  onConfirm,
  onCancel,
}: {
  draft: ShortcutBinding | null;
  check: BindingCheck | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('shortcuts');
  const blocked = check?.restriction === 'blocked';

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-1" data-shortcut-editing="">
      <div
        className="border-border-strong bg-background-subtle flex min-h-8 items-center rounded-lg border px-2"
        tabIndex={0}
        data-shortcut-editing=""
      >
        {draft ? (
          <ShortcutLabel bindings={[draft]} />
        ) : (
          <span className="text-text-secondary text-sm">{t('recorder.waiting')}</span>
        )}
      </div>
      <span data-shortcut-ignore="" className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="none"
              size="icon"
              className="size-8 rounded-lg p-0"
              aria-label={t('recorder.confirm')}
              disabled={!draft || blocked}
              onClick={onConfirm}
            >
              <Check className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('recorder.confirm')}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="none"
              size="icon"
              className="size-8 rounded-lg p-0"
              aria-label={t('recorder.cancel')}
              onClick={onCancel}
            >
              <Close className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('recorder.cancel')}</TooltipContent>
        </Tooltip>
      </span>
      {blocked ? (
        <p className="text-text-danger basis-full text-right text-xs">
          {t(`recorder.blocked.${check.reason}`)}
        </p>
      ) : null}
      {check?.restriction === 'unreliable' ? (
        <p className="text-text-secondary basis-full text-right text-xs">
          {t(`recorder.unreliable.${check.reason}`)}
        </p>
      ) : null}
    </div>
  );
}
