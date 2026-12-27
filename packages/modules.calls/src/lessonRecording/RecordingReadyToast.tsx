import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Close } from '@xipkg/icons';
import { toast } from 'sonner';
import { partialRecordingKey } from './recordingMessages';
import type { BrowserRecordingDownload } from './types';

type Offer = {
  file: BrowserRecordingDownload;
  timer: number;
  toastId?: string | number;
};

type RecordingReadyToastProps = {
  title: string;
  description: string;
  actionLabel: string;
  closeLabel: string;
  partial: boolean;
  onDownload: () => void;
  onClose: () => void;
};

const RecordingReadyToast = ({
  title,
  description,
  actionLabel,
  closeLabel,
  partial,
  onDownload,
  onClose,
}: RecordingReadyToastProps) => (
  <div
    className={
      partial
        ? 'bg-status-warning-background border-status-warning-accent text-text-primary w-[min(360px,calc(100vw-32px))] rounded-2xl border p-4 shadow-lg'
        : 'bg-background-surface border-border-default text-text-primary w-[min(360px,calc(100vw-32px))] rounded-2xl border p-4 shadow-lg'
    }
  >
    <div className="flex items-start justify-between gap-3">
      <p className="text-m-base font-semibold">{title}</p>
      <button
        type="button"
        className="group flex size-6 shrink-0 items-center justify-center bg-transparent p-0"
        aria-label={closeLabel}
        onClick={onClose}
      >
        <Close className="fill-icon-secondary group-hover:fill-icon-primary size-5" />
      </button>
    </div>
    <p className="text-s-base text-text-secondary mt-1.5 leading-snug [overflow-wrap:anywhere]">
      {description}
    </p>
    <div className="mt-3">
      <Button type="button" variant="primary" size="s" className="w-full" onClick={onDownload}>
        {actionLabel}
      </Button>
    </div>
  </div>
);

const release = ({ file, timer, toastId }: Offer) => {
  window.clearTimeout(timer);
  if (toastId !== undefined) toast.dismiss(toastId);
  file.dispose();
};

/** The account-scoped host stays mounted while navigating between lessons and other pages. */
export function useBrowserRecordingDownloads(ownerId: string | null) {
  const { t } = useTranslation('lessonRecording');
  const offers = useRef(new Map<string, Offer>());
  const mounted = useRef(false);

  const download = useCallback(
    (file: BrowserRecordingDownload) => {
      try {
        file.download();
      } catch {
        toast.error(t('downloadError'));
      }
    },
    [t],
  );

  const drop = useCallback((fileId: string) => {
    const offer = offers.current.get(fileId);
    if (!offer) return;
    offers.current.delete(fileId);
    release(offer);
  }, []);

  useEffect(() => {
    mounted.current = true;
    const pending = offers.current;
    return () => {
      mounted.current = false;
      for (const offer of pending.values()) release(offer);
      pending.clear();
    };
  }, [ownerId]);

  const showReady = useCallback(
    (file: BrowserRecordingDownload) => {
      const remaining = file.expiresAt - Date.now();
      if (!mounted.current || !ownerId || remaining <= 0 || offers.current.has(file.id)) {
        file.dispose();
        return;
      }

      const timer = window.setTimeout(() => drop(file.id), remaining);
      const offer: Offer = { file, timer };
      offers.current.set(file.id, offer);

      const description = [
        file.partial ? t(partialRecordingKey(file)) : '',
        t('readyDescription', { filename: file.filename }),
        file.storage === 'memory' ? t('recordingMemoryWarning') : '',
      ]
        .filter(Boolean)
        .join(' ');

      offer.toastId = toast.custom(
        (toastId) => (
          <RecordingReadyToast
            title={t(file.partial ? 'recordingPartialTitle' : 'ready')}
            description={description}
            actionLabel={t('download')}
            closeLabel={t('closeToast')}
            partial={Boolean(file.partial)}
            onDownload={() => download(file)}
            onClose={() => {
              toast.dismiss(toastId);
            }}
          />
        ),
        {
          unstyled: true,
          duration: Infinity,
          onDismiss: () => drop(file.id),
          onAutoClose: () => drop(file.id),
        },
      );
    },
    [download, drop, ownerId, t],
  );

  const hasMemoryFiles = () =>
    [...offers.current.values()].some(({ file }) => file.storage === 'memory');

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!hasMemoryFiles()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [ownerId]);

  return { showReady };
}
