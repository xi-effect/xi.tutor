import path from 'node:path';
import { app, BrowserWindow, ipcMain, powerMonitor } from 'electron';
import { APP_ORIGIN } from '../shared/constants';
import { WebCache } from '../web-update/cache.mjs';
import { startUpdateScheduler } from './updater-schedule';

let cache: WebCache | undefined;
export const activeInventory = () => cache?.inventory;
export const activeWebBuild = () => cache?.active ?? 'bundled';
export const isWebTrial = () => Boolean(cache?.state.trial);

export async function resolveWebBundle(): Promise<string> {
  const bundled = path.join(process.resourcesPath, 'web');
  try {
    cache = new WebCache(
      path.join(app.getPath('userData'), 'web-cache'),
      bundled,
      process.env.SOVLIUM_WEB_PUBLIC_KEY ?? '',
    );
    return await cache.open();
  } catch (error) {
    console.error('[desktop-web] using bundled fallback', error);
    cache = undefined;
    return bundled;
  }
}

export function startWebUpdates(window: BrowserWindow): void {
  if (!cache) return;
  const store = cache;
  let lastAttempt = 0;
  const check = async () => {
    if (store.state.trial) return;
    lastAttempt = Date.now();
    await store.check().catch((error) => console.warn('[desktop-web] check failed', error.message));
  };
  const scheduler = startUpdateScheduler({
    check,
    getLastAttemptAt: () => lastAttempt,
    initialDelayMs: 0,
    subscribeResume(listener) {
      powerMonitor.on('resume', listener);
      return () => {
        powerMonitor.off('resume', listener);
      };
    },
  });
  let deadline: NodeJS.Timeout | undefined;
  if (isWebTrial()) {
    // Trial window stays hidden until local React boot commits. Recovery occurs
    // before interaction and the persisted trial is rejected on the next boot.
    deadline = setTimeout(() => {
      console.warn('[desktop-web] local startup failed', store.active);
      app.relaunch();
      app.exit(1);
    }, 60000);
  }
  const trustedMainFrame = (event: Electron.IpcMainEvent) =>
    !window.isDestroyed() &&
    event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame &&
    event.senderFrame.url.startsWith(APP_ORIGIN + '/');
  const online = (event: Electron.IpcMainEvent) => {
    if (trustedMainFrame(event) && Date.now() - lastAttempt >= 60000) void check();
  };
  ipcMain.on('desktop-web:online', online);
  let confirming = false;
  const ready = async (event: Electron.IpcMainEvent) => {
    if (!deadline || confirming || !trustedMainFrame(event)) return;
    confirming = true;
    try {
      await store.confirm();
      clearTimeout(deadline);
      deadline = undefined;
      window.show();
      check();
    } catch (error) {
      console.error('[desktop-web] confirm failed', error);
    }
  };
  ipcMain.on('desktop-web:ready', ready);
  app.once('will-quit', () => {
    scheduler.stop();
    clearTimeout(deadline);
    ipcMain.off('desktop-web:ready', ready);
    ipcMain.off('desktop-web:online', online);
  });
}
