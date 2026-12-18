import { useId, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@xipkg/button';
import { useTranslation } from 'react-i18next';
import type { BrowserRecordingDownload } from './types';
import { partialRecordingKey } from './recordingMessages';

type Props = {
  files: BrowserRecordingDownload[];
  download: (file: BrowserRecordingDownload) => void;
};

const subscribeFullscreen = (callback: () => void) => {
  document.addEventListener('fullscreenchange', callback);
  return () => document.removeEventListener('fullscreenchange', callback);
};
const readFullscreen = () => document.fullscreenElement;
const noFullscreen = () => null;

export function BrowserRecordingDownloads({ files, download }: Props) {
  const { t } = useTranslation('lessonRecording');
  const labelId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const fullscreen = useSyncExternalStore(subscribeFullscreen, readFullscreen, noFullscreen);

  if (files.length === 0 || typeof document === 'undefined') return null;

  // A body portal escapes the call container's stacking context. Keep it within
  // a fullscreen container when there is one, so the launcher stays reachable.
  const host =
    fullscreen instanceof HTMLElement && !fullscreen.matches('video,audio,iframe')
      ? fullscreen
      : document.body;

  return createPortal(
    <>
      <Button
        ref={launcher}
        type="button"
        variant="secondary"
        size="s"
        aria-haspopup="dialog"
        className="fixed top-3 left-1/2 z-[220] max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full shadow-sm"
        onClick={() => {
          if (!dialog.current?.open) {
            dialog.current?.showModal();
            closeButton.current?.focus();
          }
        }}
      >
        {t('recordingDownloads', { count: files.length })}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={labelId}
        onClose={() => launcher.current?.focus()}
        className="border-border-default bg-background-surface text-text-primary backdrop:bg-background-overlay m-auto max-h-[85dvh] w-[min(26rem,calc(100%-2rem))] overflow-auto rounded-2xl border p-4 shadow-xl"
      >
        <header className="mb-3 flex items-center justify-between gap-3">
          <h2 id={labelId} className="m-0 text-base font-semibold">
            {t('recordingDownloads', { count: files.length })}
          </h2>
          <Button
            ref={closeButton}
            variant="secondary"
            size="s"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            {t('closeDownloads')}
          </Button>
        </header>
        <p className="text-text-secondary m-0 text-xs">{t('recordingDownloadsHelp')}</p>
        <ul className="m-0 mt-2 flex max-h-[55dvh] flex-col gap-2 overflow-auto p-0">
          {files.map((file) => (
            <li key={file.id} className="bg-background-subtle list-none rounded-lg p-2.5">
              <p className="m-0 text-sm font-medium [overflow-wrap:anywhere]">{file.filename}</p>
              {file.partial && (
                <p className="text-status-warning-text mt-1 text-xs">
                  {t(partialRecordingKey(file))}
                </p>
              )}
              {file.storage === 'memory' && (
                <p className="text-text-secondary m-0 mt-1 text-xs">
                  {t('recordingMemoryWarning')}
                </p>
              )}
              <Button
                variant="secondary"
                size="s"
                type="button"
                className="mt-2"
                onClick={() => download(file)}
              >
                {t('download')}
              </Button>
            </li>
          ))}
        </ul>
      </dialog>
    </>,
    host,
  );
}
