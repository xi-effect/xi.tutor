import { useTranslation } from 'react-i18next';
import { stopEvent } from '../constants';

type AudioPlayerErrorProps = {
  message: string;
  retry: () => void;
};

export function AudioPlayerError({ message, retry }: AudioPlayerErrorProps) {
  const { t } = useTranslation('board');
  return (
    <div
      style={{ pointerEvents: 'none' }}
      className="text-text-disabled flex h-full w-full items-center justify-center gap-2 px-4"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-text-disabled">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M15 9l-6 6M9 9l6 6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-xs">{message}</span>
      <button
        type="button"
        className="text-text-primary shrink-0 text-xs underline"
        style={{ pointerEvents: 'auto', touchAction: 'manipulation' }}
        onPointerDown={stopEvent}
        onDoubleClick={stopEvent}
        onClick={(event) => {
          stopEvent(event);
          retry();
        }}
      >
        {t('problem.retry')}
      </button>
    </div>
  );
}
