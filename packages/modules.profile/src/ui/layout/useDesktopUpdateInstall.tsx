import { useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@xipkg/button';
import { getSovliumDesktop } from 'common.platform';
import { useTranslation } from 'react-i18next';

const secondaryButtonClass =
  'bg-background-page text-text-secondary hover:bg-background-subtle hover:text-text-secondary focus:bg-background-subtle focus:text-text-secondary active:bg-background-subtle active:text-text-secondary h-auto appearance-none px-5 py-2.5';
const primaryButtonClass = 'h-auto appearance-none px-5 py-2.5';

/**
 * Runs an update install. While a lesson is open, asks before restarting sovlium.
 */
export function useDesktopUpdateInstall(): {
  install(run: () => Promise<unknown> | void): void;
  dialog: ReactElement | null;
} {
  const { t } = useTranslation('profile');
  const [open, setOpen] = useState(false);
  const runRef = useRef<(() => Promise<unknown> | void) | null>(null);

  const install = (run: () => Promise<unknown> | void) => {
    const desktop = getSovliumDesktop();
    if (!desktop) {
      void run();
      return;
    }
    void desktop.conference
      .getState()
      .then((conference) => {
        if (!conference.active) {
          void run();
          return;
        }
        runRef.current = run;
        setOpen(true);
      })
      .catch(() => {
        void run();
      });
  };

  const close = () => {
    runRef.current = null;
    setOpen(false);
  };

  const dialog =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[4000] flex items-center justify-center bg-black/50 p-6"
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="sovlium-update-call-title"
              className="bg-background-surface border-border-default flex w-full max-w-md flex-col gap-4 rounded-2xl border p-6 shadow-2xl"
            >
              <h2
                id="sovlium-update-call-title"
                className="text-text-primary text-l-base font-semibold"
              >
                {t('about.callTitle')}
              </h2>
              <p className="text-text-secondary text-s-base">{t('about.callBody')}</p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="none"
                  size="m"
                  className={secondaryButtonClass}
                  onClick={close}
                >
                  {t('about.continueLesson')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="m"
                  className={primaryButtonClass}
                  onClick={() => {
                    const run = runRef.current;
                    runRef.current = null;
                    setOpen(false);
                    if (run) void run();
                  }}
                >
                  {t('about.restart')}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return { install, dialog };
}
