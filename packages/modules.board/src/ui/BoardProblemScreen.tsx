import { useState } from 'react';
import { reloadFreshApp } from 'common.utils';
import { useTranslation } from 'react-i18next';

type BoardProblemScreenProps = {
  message: string;
  /** Жёсткая перезагрузка нужна, когда обычное обновление оставляет старые файлы приложения. */
  freshReload?: boolean;
  retryLabel?: string;
  onRetry?: () => void;
  compact?: boolean;
};

export const BoardProblemScreen = ({
  message,
  freshReload = false,
  retryLabel,
  onRetry,
  compact = false,
}: BoardProblemScreenProps) => {
  const { t } = useTranslation('board');
  const [reloading, setReloading] = useState(false);

  return (
    <div
      className={
        compact
          ? 'text-text-secondary flex h-full w-full flex-col items-center justify-center gap-3 p-3 text-center text-xs'
          : 'text-text-secondary flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-sm'
      }
    >
      <p>{message}</p>
      {onRetry && retryLabel && (
        <button type="button" className="text-text-primary underline" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
      {freshReload && (
        <button
          type="button"
          className="text-text-primary underline disabled:opacity-60"
          disabled={reloading}
          onClick={() => {
            setReloading(true);
            void reloadFreshApp();
          }}
        >
          {t('problem.reload')}
        </button>
      )}
    </div>
  );
};
