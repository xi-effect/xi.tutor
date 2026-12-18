import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { restoreBrowserRecordingDownloads } from './sinks';
import { partialRecordingKey } from './recordingMessages';
import type { BrowserRecordingDownload } from './types';

type Offer = {
  file: BrowserRecordingDownload;
  timer: number;
  toastId?: ReturnType<typeof toast>;
};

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
  const [files, setFiles] = useState<BrowserRecordingDownload[]>([]);
  const [restoring, setRestoring] = useState(Boolean(ownerId));

  const syncFiles = useCallback(() => {
    setFiles(
      [...offers.current.values()]
        .map(({ file }) => file)
        .sort((a, b) => b.expiresAt - a.expiresAt),
    );
  }, []);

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

  const keep = useCallback(
    (file: BrowserRecordingDownload) => {
      const remaining = file.expiresAt - Date.now();
      if (!mounted.current || !ownerId || remaining <= 0 || offers.current.has(file.id)) {
        file.dispose();
        return;
      }

      const timer = window.setTimeout(() => {
        const offer = offers.current.get(file.id);
        if (!offer) return;
        offers.current.delete(file.id);
        release(offer);
        syncFiles();
      }, remaining);
      const offer: Offer = { file, timer };
      offers.current.set(file.id, offer);
      syncFiles();
      return offer;
    },
    [ownerId, syncFiles],
  );

  useEffect(() => {
    mounted.current = true;
    let active = true;
    const pending = offers.current;
    if (ownerId) {
      void restoreBrowserRecordingDownloads(ownerId)
        .then((restored) => {
          for (const file of restored) {
            if (active) keep(file);
            else file.dispose();
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setRestoring(false);
        });
    }
    return () => {
      active = false;
      mounted.current = false;
      for (const offer of pending.values()) release(offer);
      pending.clear();
    };
  }, [keep, ownerId]);

  const hasMemoryFiles = files.some((file) => file.storage === 'memory');
  useEffect(() => {
    if (!hasMemoryFiles) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [hasMemoryFiles]);

  const showReady = useCallback(
    (file: BrowserRecordingDownload) => {
      const offer = keep(file);
      if (!offer) return;
      const description = t('readyDescription', { filename: file.filename });
      const notice = file.partial ? toast.warning : toast;
      offer.toastId = notice(t(file.partial ? 'recordingPartialTitle' : 'ready'), {
        description: [
          file.partial ? t(partialRecordingKey(file)) : '',
          description,
          file.storage === 'memory' ? t('recordingMemoryWarning') : '',
        ]
          .filter(Boolean)
          .join(' '),
        action: {
          label: t('download'),
          onClick: (event) => {
            // The browser does not report whether a download finished.
            event.preventDefault();
            download(file);
          },
        },
        classNames: { description: '[overflow-wrap:anywhere]' },
        duration: 15_000,
        closeButton: true,
      });
    },
    [download, keep, t],
  );

  return { files, download, restoring, showReady };
}
