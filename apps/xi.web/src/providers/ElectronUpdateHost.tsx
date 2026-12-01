import { useEffect, useState } from 'react';
import { Button } from '@xipkg/button';
import { getSovliumDesktop, isElectronMainSurface, type UpdaterState } from 'common.platform';
import { useDesktopUpdateInstall } from 'modules.profile';
import { useTranslation } from 'react-i18next';

const LATER_PREFIX = 'sovlium.desktop-update.later.';

function laterKey(version: string): string {
  return `${LATER_PREFIX}${version}`;
}

function rememberedLater(version: string | null): boolean {
  if (!version) return false;
  try {
    return sessionStorage.getItem(laterKey(version)) === '1';
  } catch {
    return false;
  }
}

function rememberLater(version: string): void {
  try {
    sessionStorage.setItem(laterKey(version), '1');
  } catch {
    // a private window can refuse storage; the banner stays until the next navigation
  }
}

export function ElectronUpdateHost() {
  const { t } = useTranslation('profile');
  const updateInstall = useDesktopUpdateInstall();
  const [state, setState] = useState<UpdaterState | null>(null);
  const [laterVersion, setLaterVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!isElectronMainSurface()) return;
    const desktop = getSovliumDesktop();
    if (!desktop) return;

    const stop = desktop.updater.onStateChanged((next) => {
      setState(next);
    });
    void desktop.updater.getState().then((next) => {
      setState((current) => current ?? next);
    });
    return stop;
  }, []);

  if (!state) return updateInstall.dialog;

  if (state.delivery === 'manual') {
    if (state.status !== 'available') return updateInstall.dialog;
    return (
      <>
        {updateInstall.dialog}
        <UpdateBanner
          title="Доступна новая версия sovlium"
          detail={
            state.version
              ? `Версия ${state.version}. Пока обновления на Mac устанавливаются вручную.`
              : 'Пока обновления на Mac устанавливаются вручную.'
          }
          actionLabel="Скачать обновление"
          onAction={() => {
            void getSovliumDesktop()?.updater.openRelease();
          }}
        />
      </>
    );
  }

  const postponed = laterVersion === state.version || rememberedLater(state.version);

  if (state.status === 'downloaded' && state.canInstall && !postponed) {
    return (
      <>
        {updateInstall.dialog}
        <UpdateBanner
          title={t('about.readyTitle')}
          detail={t('about.ready')}
          actionLabel={t('about.restart')}
          secondaryLabel={t('about.later')}
          onAction={() => {
            updateInstall.install(() => getSovliumDesktop()?.updater.install());
          }}
          onSecondary={() => {
            if (!state.version) return;
            rememberLater(state.version);
            setLaterVersion(state.version);
          }}
        />
      </>
    );
  }

  if (state.status === 'downloading') {
    const detail = state.version
      ? t('about.downloadingProgress', {
          version: state.version,
          percent: state.percent === null ? '0' : String(state.percent),
        })
      : undefined;
    return (
      <>
        {updateInstall.dialog}
        <UpdateBanner title={t('about.downloading')} detail={detail} />
      </>
    );
  }

  if (state.status === 'error' && state.version) {
    const downloadError = (state.message ?? '').startsWith('Не удалось скачать обновление');
    return (
      <>
        {updateInstall.dialog}
        <UpdateBanner
          title={
            downloadError ? t('about.downloadFailed') : (state.message ?? t('about.downloadFailed'))
          }
          detail={downloadError ? (state.message ?? undefined) : undefined}
          actionLabel={t('about.retry')}
          onAction={() => {
            void getSovliumDesktop()?.updater.check();
          }}
        />
      </>
    );
  }

  return updateInstall.dialog;
}

function UpdateBanner({
  title,
  detail,
  actionLabel,
  secondaryLabel,
  onAction,
  onSecondary,
}: {
  title: string;
  detail?: string;
  actionLabel?: string;
  secondaryLabel?: string;
  onAction?: () => void;
  onSecondary?: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-90 flex justify-center px-4">
      <div className="bg-background-surface border-border-default pointer-events-auto flex max-w-[calc(100vw-32px)] items-center gap-3 rounded-2xl border px-4 py-3 shadow-lg">
        <div className="flex min-w-0 flex-col">
          <p className="text-text-primary text-sm font-medium">{title}</p>
          {detail ? <p className="text-text-secondary text-xs">{detail}</p> : null}
        </div>
        {secondaryLabel && onSecondary ? (
          <Button
            type="button"
            variant="none"
            size="s"
            className="h-auto appearance-none"
            onClick={onSecondary}
          >
            {secondaryLabel}
          </Button>
        ) : null}
        {actionLabel && onAction ? (
          <Button
            type="button"
            variant="primary"
            size="s"
            className="h-auto appearance-none"
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
