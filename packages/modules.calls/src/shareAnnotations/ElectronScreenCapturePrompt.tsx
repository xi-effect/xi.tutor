/**
 * macOS screen-recording gate for the conference share button and for
 * «Выбрать экран». Camera and microphone already have their own dialog;
 * screen capture does not, and without it the share button fails in silence.
 */

import { useEffect, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@xipkg/button';
import {
  isElectronShell,
  registerScreenCapturePrompt,
  requestMediaPermission,
} from 'common.platform';

const modalButtonClass = 'h-auto appearance-none px-5 py-2.5';
const secondaryButtonClass =
  'bg-background-page text-text-secondary hover:bg-background-subtle hover:text-text-secondary focus:bg-background-subtle focus:text-text-secondary active:bg-background-subtle active:text-text-secondary h-auto appearance-none px-5 py-2.5';

const TITLE = 'Разрешите запись экрана';
const TEXT =
  'Чтобы показать экран, включите sovlium в разделе «Запись экрана» системных настроек. Если переключатель уже включён, удалите строку и добавьте приложение снова, затем полностью перезапустите sovlium.';

type Pending = {
  resolve(allowed: boolean): void;
};

export function ElectronScreenCapturePrompt(): ReactElement | null {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    if (!isElectronShell()) return;
    return registerScreenCapturePrompt(
      () =>
        new Promise<boolean>((resolve) => {
          setPending((current) => {
            current?.resolve(false);
            return { resolve };
          });
        }),
    );
  }, []);

  const close = () => {
    setPending((current) => {
      current?.resolve(false);
      return null;
    });
  };

  useEffect(() => {
    if (!pending) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPending((current) => {
        current?.resolve(false);
        return null;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending]);

  if (!pending) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[4000] flex items-center justify-center bg-black/50 p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={TITLE}
        className="bg-background-surface border-border-default flex w-full max-w-md flex-col gap-4 rounded-2xl border p-6 shadow-2xl"
      >
        <h2 className="text-text-primary text-l-base font-semibold">{TITLE}</h2>
        <p className="text-text-secondary text-s-base">{TEXT}</p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="none"
            size="m"
            className={secondaryButtonClass}
            onClick={close}
          >
            Закрыть
          </Button>
          <Button
            type="button"
            variant="primary"
            size="m"
            className={modalButtonClass}
            onClick={() => {
              void requestMediaPermission('screen').catch((err) => {
                console.warn('[modules.calls] screen recording settings were not opened', err);
              });
            }}
          >
            Открыть настройки
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
