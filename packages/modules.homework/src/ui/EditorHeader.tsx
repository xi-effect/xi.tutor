import { Button } from '@xipkg/button';
import { ArrowLeft } from '@xipkg/icons';
import { Input } from '@xipkg/input';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { cn } from '@xipkg/utils';
import {
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
} from 'common.ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { HOMEWORK_TITLE_MAX } from '../types';

export type EditorMode = 'edit' | 'preview' | 'settings';

type EditorHeaderProps = {
  title: string;
  status: 'saving' | 'saved' | 'error';
  locked: boolean;
  onRetry: () => void;
  onCopy: () => void;
  onPrimary: () => void;
  template: boolean;
  mode: EditorMode;
  onTitle: (title: string) => void;
  onBack: () => void;
  onMode: (mode: EditorMode) => void;
};

const isEditorMode = (value: string): value is EditorMode =>
  value === 'edit' || value === 'preview' || value === 'settings';

export const EditorHeader = ({
  title,
  status,
  locked,
  onRetry,
  onCopy,
  onPrimary,
  template,
  mode,
  onTitle,
  onBack,
  onMode,
}: EditorHeaderProps) => {
  const { t } = useTranslation('homeworkEditor');
  const tabs = useMemo(
    () =>
      [
        { id: 'edit', label: t('modes.edit') },
        { id: 'preview', label: t('modes.preview') },
        { id: 'settings', label: t('modes.settings') },
      ].filter((tab) => !locked || tab.id !== 'edit'),
    [locked, t],
  );

  return (
    <div className="flex shrink-0 flex-col">
      <header className="grid min-h-14 w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 bg-transparent px-2 sm:px-5">
        <Button
          type="button"
          variant="none"
          size="icon"
          className="size-10"
          aria-label={t('back')}
          onClick={onBack}
        >
          <ArrowLeft className="fill-icon-primary size-5" />
        </Button>

        <div className="min-w-0">
          {locked || mode === 'preview' ? (
            <p className="text-text-primary truncate text-base font-semibold sm:text-lg">
              {title || t('titlePlaceholder')}
            </p>
          ) : (
            <Input
              value={title}
              maxLength={HOMEWORK_TITLE_MAX}
              placeholder={t('titlePlaceholder')}
              aria-label={t('title')}
              className="text-text-primary h-10 w-full min-w-0 truncate border-none bg-transparent px-1 text-base font-semibold shadow-none sm:px-2 sm:text-lg"
              onChange={(event) => onTitle(event.target.value)}
            />
          )}
        </div>
        <div className="flex items-center gap-3">
          {!locked && (
            <span role="status" className="text-text-secondary hidden text-xs sm:block">
              {t('status.' + status)}
            </span>
          )}
          <Button
            size="s"
            className="!h-9 shrink-0 rounded-[10px] px-4"
            onClick={locked ? onCopy : onPrimary}
          >
            {t(locked ? 'copy' : template ? 'useTemplate' : 'assign')}
          </Button>
        </div>
      </header>

      {!locked && (
        <div className="text-text-secondary px-3 pb-1 text-center text-xs sm:hidden" role="status">
          {t('status.' + status)}
        </div>
      )}
      {status === 'error' && (
        <button className="text-text-link pb-2 text-sm" onClick={onRetry}>
          {t('retry')}
        </button>
      )}
      <div className="flex justify-center px-2 pb-2">
        <SwitcherAnimate
          tabs={tabs}
          activeTab={mode}
          onChange={(tabId) => {
            if (isEditorMode(tabId)) onMode(tabId);
          }}
          className={cn(pageSwitcherTrackClass, 'max-w-full')}
          tabClassName={cn(pageSwitcherTabClass, '!px-1 !text-xs sm:!px-4 sm:!text-sm')}
          indicatorClassName={pageSwitcherIndicatorClass}
        />
      </div>
    </div>
  );
};
