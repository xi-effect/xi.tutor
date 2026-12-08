import { useEffect, useState } from 'react';
import { Button } from '@xipkg/button';
import { ArrowUpRight } from '@xipkg/icons';
import { getSovliumDesktop, isElectronShell, type UpdaterState } from 'common.platform';
import { useTranslation } from 'react-i18next';
import { SettingsGroup } from './SettingsGroup';
import { useDesktopUpdateInstall } from './useDesktopUpdateInstall';

const DOWNLOAD_PAGE_URL = 'https://sovlium.ru/desktop';
const SUPPORT_URL = 'https://support.sovlium.ru';

type AppMeta = {
  version: string;
  build: string;
  isDebug: boolean;
};

export function DesktopAbout() {
  const { t } = useTranslation('profile');
  const electron = isElectronShell();
  const [meta, setMeta] = useState<AppMeta | null>(null);
  const [update, setUpdate] = useState<UpdaterState | null>(null);
  const [pending, setPending] = useState(false);
  const updateInstall = useDesktopUpdateInstall();

  useEffect(() => {
    if (!electron) return;
    const desktop = getSovliumDesktop();
    if (!desktop) return;

    let alive = true;
    void desktop.app.getInfo().then((info) => {
      if (!alive) return;
      setMeta({
        version: info.version,
        build: info.build || 'dev',
        isDebug: info.isDebug,
      });
    });

    const stop = desktop.updater.onStateChanged((next) => {
      if (alive) setUpdate(next);
    });
    void desktop.updater.getState().then((next) => {
      if (alive) setUpdate((current) => current ?? next);
    });

    return () => {
      alive = false;
      stop();
    };
  }, [electron]);

  if (!electron || !meta) return null;

  const action = nextAction(meta, update, t);
  const details = statusLine(meta, update, t);

  return (
    <div className="flex w-full flex-col gap-6">
      {updateInstall.dialog}
      <SettingsGroup title={t('about.name')} description={t('about.beta')}>
        <Fact label={t('about.version')} value={meta.version} />
        <Fact label={t('about.build')} value={meta.build} />
      </SettingsGroup>

      {!meta.isDebug && (details || action) ? (
        <SettingsGroup title={t('about.updates')}>
          {details ? <p className="text-text-secondary text-sm leading-5">{details}</p> : null}
          {action ? (
            <Button
              type="button"
              variant="primary"
              size="s"
              className="h-auto w-fit appearance-none"
              disabled={pending}
              data-umami-event="desktop_app"
              data-umami-event-action={updateActionName(update)}
              onClick={() => {
                const desktop = getSovliumDesktop();
                if (!desktop) return;
                const run = () => {
                  setPending(true);
                  void action.run(desktop).finally(() => {
                    setPending(false);
                  });
                };
                if (update?.status === 'downloaded' && update.delivery !== 'manual') {
                  updateInstall.install(run);
                  return;
                }
                run();
              }}
            >
              {action.label}
            </Button>
          ) : null}
        </SettingsGroup>
      ) : null}

      <SettingsGroup title={t('about.links')}>
        <ExternalLink
          label={t('about.downloadPage')}
          action="open_page"
          onClick={() => openPage(DOWNLOAD_PAGE_URL)}
        />
        <ExternalLink
          label={t('about.support')}
          action="support"
          onClick={() => openPage(SUPPORT_URL)}
        />
      </SettingsGroup>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-text-secondary text-sm">{label}</span>
      <span className="text-text-primary text-sm font-medium">{value}</span>
    </div>
  );
}

function ExternalLink({
  label,
  action,
  onClick,
}: {
  label: string;
  action: string;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      className="text-text-primary hover:bg-background-subtle -mx-1 flex w-[calc(100%+0.5rem)] items-center justify-between rounded-xl bg-transparent px-1 py-2 text-left text-base"
      data-umami-event="desktop_app"
      data-umami-event-action={action}
      onClick={onClick}
    >
      <span>{label}</span>
      <ArrowUpRight className="fill-icon-secondary size-4 shrink-0" aria-hidden />
    </button>
  );
}

function updateActionName(update: UpdaterState | null): string {
  if (!update) return 'check';
  if (update.status === 'downloaded') return 'install';
  if (update.status === 'available') return 'download';
  return 'check';
}

function openPage(url: string): void {
  const desktop = getSovliumDesktop();
  if (!desktop) return;
  void desktop.external.openUrl(url);
}

function statusLine(
  meta: AppMeta,
  update: UpdaterState | null,
  t: (key: string, options?: Record<string, string>) => string,
): string | null {
  if (meta.isDebug || !update) return null;
  if (update.status === 'available' && update.delivery === 'manual') {
    return update.message || t('about.manualUpdate');
  }
  if (update.status === 'available' && update.version) {
    return t('about.available', { version: update.version });
  }
  if (update.status === 'downloading') {
    if (!update.version) return t('about.downloading');
    return `${t('about.downloading')}. ${t('about.downloadingProgress', {
      version: update.version,
      percent: update.percent === null ? '0' : String(update.percent),
    })}`;
  }
  if (update.status === 'downloaded') {
    return update.version ? t('about.readyVersion', { version: update.version }) : t('about.ready');
  }
  if (update.status === 'checking') return t('about.checking');
  if (update.status === 'not-available') return update.message;
  if (update.status === 'error') {
    return update.message || t('about.checkFailed');
  }
  return null;
}

function nextAction(
  meta: AppMeta,
  update: UpdaterState | null,
  t: (key: string) => string,
): {
  label: string;
  run: (desktop: NonNullable<ReturnType<typeof getSovliumDesktop>>) => Promise<unknown>;
} | null {
  if (meta.isDebug || !update) return null;
  if (update.status === 'downloaded' && update.canInstall && update.delivery !== 'manual') {
    return {
      label: t('about.restart'),
      run: (desktop) => desktop.updater.install(),
    };
  }
  if (update.status === 'available' && update.delivery === 'manual') {
    return {
      label: t('about.downloadUpdate'),
      run: (desktop) => desktop.updater.openRelease(),
    };
  }
  if (update.status === 'available') {
    return {
      label: t('about.downloadUpdate'),
      run: (desktop) => desktop.updater.download(),
    };
  }
  if (update.status === 'error') {
    return {
      label: t('about.retry'),
      run: (desktop) => desktop.updater.check(),
    };
  }
  if (update.status === 'not-available') {
    return {
      label: t('about.check'),
      run: (desktop) => desktop.updater.check(),
    };
  }
  return null;
}
