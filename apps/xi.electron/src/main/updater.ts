import { createRequire } from 'node:module';
import { app, BrowserWindow, powerMonitor } from 'electron';
import type { AppUpdater } from 'electron-updater';
import { EVENTS } from '../shared/channels';
import { DESKTOP_DOWNLOAD_PAGE_URL } from '../shared/constants';
import type { UpdaterState } from '../shared/types';
import { openExternalUrl } from './navigation';
import { sendToRenderer } from './send';
import {
  UPDATE_COPY,
  isDesktopDownloadPage,
  manualUpdateMessage,
  stableReleaseVersion,
  updateDelivery,
  updateFeedUrl,
} from './updater-feed';
import {
  createUpdateCheckGate,
  resolveCheckEvent,
  type UpdateCheckEvent,
  type UpdateCheckSource,
} from './updater-policy';
import { startUpdateScheduler } from './updater-schedule';
import {
  applyUpdaterPlan,
  installNow,
  updaterRuntimePlan,
  versionAnnouncement,
} from './updater-plan';

const nodeRequire = createRequire(import.meta.url);

function emptyState(): UpdaterState {
  return {
    status: 'not-available',
    version: null,
    percent: null,
    releaseUrl: null,
    canInstall: false,
    delivery: updateDelivery(process.platform),
    message: null,
  };
}

let state: UpdaterState = emptyState();
let updaterPromise: Promise<AppUpdater> | null = null;
let updaterInstance: AppUpdater | null = null;
/** Windows is ending the session. A silent installer started now can be killed halfway. */
let sessionEnding = false;
let checkTask: Promise<UpdaterState> | null = null;
let checkFailureRecorded = false;
let updateSchedule: { stop: () => void } | null = null;
const updateCheckGate = createUpdateCheckGate();

export function getUpdaterState(): UpdaterState {
  return state;
}

function sameSnapshot(left: UpdaterState, right: UpdaterState): boolean {
  return (
    left.status === right.status &&
    left.version === right.version &&
    left.percent === right.percent &&
    left.releaseUrl === right.releaseUrl &&
    left.canInstall === right.canInstall &&
    left.delivery === right.delivery &&
    left.message === right.message
  );
}

function emit(next: UpdaterState): void {
  if (sameSnapshot(state, next)) return;
  state = next;
  for (const window of BrowserWindow.getAllWindows()) {
    sendToRenderer(window.webContents, EVENTS.updaterState, next);
  }
}

function view(patch: Partial<UpdaterState> & Pick<UpdaterState, 'status'>): UpdaterState {
  return {
    status: patch.status,
    version: patch.version ?? null,
    percent: patch.percent ?? null,
    releaseUrl: patch.releaseUrl ?? null,
    canInstall: patch.canInstall ?? false,
    delivery: patch.delivery ?? updateDelivery(process.platform),
    message: patch.message ?? null,
  };
}

function errorState(message: string): UpdaterState {
  return view({
    status: 'error',
    version: state.version,
    releaseUrl: state.releaseUrl,
    delivery: state.delivery,
    message,
  });
}

async function logUpdaterError(error: unknown): Promise<void> {
  try {
    const logModule = await import('electron-log/main');
    logModule.default.error('[xi.electron] updater', error);
  } catch (logError) {
    console.error('[xi.electron] updater', error, logError);
  }
}

async function reportError(
  error: unknown,
  message: string = UPDATE_COPY.checkFailed,
): Promise<void> {
  await logUpdaterError(error);
  emit(errorState(message));
}

async function loadUpdater(): Promise<AppUpdater> {
  if (!updaterPromise) updaterPromise = createUpdater();
  return updaterPromise;
}

function loadAutoUpdater(): AppUpdater {
  const updater = nodeRequire('electron-updater') as { autoUpdater?: AppUpdater };
  if (!updater.autoUpdater) {
    throw new Error('electron-updater did not export autoUpdater');
  }
  return updater.autoUpdater;
}

async function createUpdater(): Promise<AppUpdater> {
  try {
    const autoUpdater = loadAutoUpdater();
    const logModule = await import('electron-log/main');
    const log = logModule.default;
    log.transports.file.level = 'info';
    autoUpdater.logger = {
      info: (...args: unknown[]) => log.info(...args),
      warn: (...args: unknown[]) => log.warn(...args),
      error: (...args: unknown[]) => log.error(...args),
      debug: (...args: unknown[]) => log.debug(...args),
    };
    applyUpdaterPlan(autoUpdater, updaterRuntimePlan(process.platform));
    if (sessionEnding) autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = false;
    autoUpdater.allowDowngrade = false;
    // Same directory as app-update.yml. Runtime wins if the baked file is stale.
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: updateFeedUrl(),
      channel: 'latest',
    });
    bindUpdater(autoUpdater);
    updaterInstance = autoUpdater;
    return autoUpdater;
  } catch (error) {
    updaterPromise = null;
    throw error;
  }
}

function availableState(version: string): UpdaterState {
  if (updateDelivery(process.platform) === 'manual') {
    return view({
      status: 'available',
      version,
      releaseUrl: DESKTOP_DOWNLOAD_PAGE_URL,
      delivery: 'manual',
      message: manualUpdateMessage(version),
    });
  }
  return view({
    status: 'available',
    version,
    delivery: 'auto',
  });
}

/** First failure of this attempt wins. A settled result is not turned into an error. */
function rememberCheckFailure(): boolean {
  if (!updateCheckGate.fail()) return false;
  if (checkFailureRecorded) return false;
  checkFailureRecorded = true;
  return true;
}

function showCheckFailure(error: unknown): void {
  if (!rememberCheckFailure()) return;
  if (updateCheckGate.reportsToUser()) emit(errorState(UPDATE_COPY.checkFailed));
  void logUpdaterError(error);
}

function applyAvailable(version: string): void {
  updateCheckGate.noteSettled();
  const ui = resolveCheckEvent(state, updateCheckGate.reportsToUser(), {
    kind: 'available',
    version,
  });
  if (ui.kind === 'available') emit(availableState(ui.version));
}

function applyCheckEvent(event: UpdateCheckEvent): void {
  const ui = resolveCheckEvent(state, updateCheckGate.reportsToUser(), event);
  if (ui.kind === 'checking') emit(view({ status: 'checking' }));
  if (ui.kind === 'not-available') {
    emit(view({ status: 'not-available', message: UPDATE_COPY.upToDate }));
  }
}

function bindUpdater(autoUpdater: AppUpdater): void {
  autoUpdater.on('checking-for-update', () => {
    applyCheckEvent({ kind: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    const plan = updaterRuntimePlan(process.platform);
    // A newer build published while this one is downloading or already cached
    // waits. Replacing it would drop the package the user can install.
    if (versionAnnouncement(state.status, plan) === 'keep') return;
    const version = stableReleaseVersion(info.version);
    if (!version) {
      showCheckFailure(new Error('updater announced a version that is not X.Y.Z'));
      return;
    }
    if (versionAnnouncement(state.status, plan) === 'download') {
      updateCheckGate.noteSettled();
      emit(
        view({
          status: 'downloading',
          version,
          percent: 0,
          delivery: 'auto',
        }),
      );
      return;
    }
    applyAvailable(version);
  });

  autoUpdater.on('download-progress', (progress) => {
    if (updateDelivery(process.platform) !== 'auto') return;
    const percent = Number.isFinite(progress.percent)
      ? Math.max(0, Math.min(100, Math.round(progress.percent)))
      : null;
    emit(
      view({
        status: 'downloading',
        version: state.version,
        percent,
        releaseUrl: state.releaseUrl,
        delivery: 'auto',
      }),
    );
  });

  autoUpdater.on('update-downloaded', (info) => {
    const version = stableReleaseVersion(info.version) ?? state.version;
    if (updateDelivery(process.platform) !== 'auto' || !version) {
      emit(version ? availableState(version) : errorState(UPDATE_COPY.installFailed));
      return;
    }
    emit(
      view({
        status: 'downloaded',
        version,
        percent: 100,
        canInstall: true,
        delivery: 'auto',
      }),
    );
  });

  autoUpdater.on('update-not-available', () => {
    if (state.status === 'downloading' || state.status === 'downloaded') return;
    updateCheckGate.noteSettled();
    applyCheckEvent({ kind: 'not-available' });
  });

  autoUpdater.on('error', (error) => {
    if (state.status === 'downloading' || state.status === 'downloaded') {
      const message =
        state.status === 'downloading' ? UPDATE_COPY.downloadFailed : UPDATE_COPY.installFailed;
      void reportError(error, message);
      return;
    }
    // Squirrel.Mac can emit after a read-only check on an unsigned build.
    // That must not replace a finished result or block the app.
    if (updateDelivery(process.platform) === 'manual' && state.status !== 'checking') {
      void logUpdaterError(error);
      rememberCheckFailure();
      return;
    }
    showCheckFailure(error);
  });
}

/**
 * Packaged-app updater.
 *
 * The feed is the generic directory `https://releases.sovlium.ru/desktop/`.
 * electron-updater reads `latest.yml` or `latest-mac.yml` from it.
 * On Windows a found update downloads on its own. Closing the app installs it
 * silently; «Перезапустить и обновить» installs it silently and relaunches.
 * Unsigned macOS only announces the version. The download page stays manual.
 *
 * Call once after `app.whenReady()`. Dev builds do not schedule checks.
 */
function holdInstallForSessionEnd(): void {
  sessionEnding = true;
  if (updaterInstance) updaterInstance.autoInstallOnAppQuit = false;
}

export function initUpdater(): void {
  if (!app.isPackaged || updateSchedule) return;
  powerMonitor.on('shutdown', holdInstallForSessionEnd);
  updateSchedule = startUpdateScheduler({
    check: () => checkForUpdates({ source: 'automatic' }),
    getLastAttemptAt: () => updateCheckGate.lastAttemptAt(),
    subscribeResume: (listener) => {
      powerMonitor.on('resume', listener);
      return () => {
        powerMonitor.removeListener('resume', listener);
      };
    },
    subscribeQuit: (listener) => {
      app.on('will-quit', listener);
      return () => {
        app.removeListener('will-quit', listener);
      };
    },
    logError: (error) => {
      void logUpdaterError(error);
    },
  });
}

async function performCheck(): Promise<UpdaterState> {
  try {
    applyCheckEvent({ kind: 'checking' });
    const updater = await loadUpdater();
    const result = await updater.checkForUpdates();
    if (result == null) {
      showCheckFailure(new Error('updater check returned no result'));
    }
  } catch (error) {
    showCheckFailure(error);
  }
  return state;
}

/**
 * Shared check for the scheduler, wake-from-sleep, and the About button.
 * `source` defaults to manual so an explicit user action keeps its status text.
 * Automatic failures are logged and do not replace a banner already on screen.
 */
export async function checkForUpdates(options?: {
  source?: UpdateCheckSource;
}): Promise<UpdaterState> {
  const source = options?.source ?? 'manual';
  if (!app.isPackaged) {
    emit(emptyState());
    return state;
  }

  const started = updateCheckGate.begin(source, state.status);
  if (started.action === 'skip') return state;
  if (started.action === 'join') {
    if (started.feedback === 'checking') emit(view({ status: 'checking' }));
    else if (started.feedback === 'error') emit(errorState(UPDATE_COPY.checkFailed));
    return checkTask ?? state;
  }

  checkFailureRecorded = false;
  let resolveTask: (value: UpdaterState) => void = () => {};
  const task = new Promise<UpdaterState>((resolve) => {
    resolveTask = resolve;
  });
  checkTask = task;

  void performCheck()
    .then((result) => {
      resolveTask(result);
    })
    .catch((error: unknown) => {
      console.error('[xi.electron] updater', error);
      resolveTask(state);
    })
    .finally(() => {
      updateCheckGate.finish();
      if (checkTask === task) checkTask = null;
    });

  return task;
}

export async function downloadAvailableUpdate(): Promise<boolean> {
  if (!app.isPackaged || updateDelivery(process.platform) !== 'auto') return false;
  if (state.status === 'downloading' || state.status === 'downloaded') return false;
  if (checkTask) await checkTask;
  if (state.status !== 'available') return false;
  // Claim the download before the next await so a second click cannot restart it.
  emit(
    view({
      status: 'downloading',
      version: state.version,
      percent: 0,
      releaseUrl: state.releaseUrl,
      delivery: 'auto',
    }),
  );
  try {
    const updater = await loadUpdater();
    void updater.downloadUpdate().catch((error: unknown) => {
      void reportError(error, UPDATE_COPY.downloadFailed);
    });
    return true;
  } catch (error) {
    await reportError(error, UPDATE_COPY.downloadFailed);
    return false;
  }
}

export async function installDownloadedUpdate(): Promise<boolean> {
  const plan = updaterRuntimePlan(process.platform);
  if (!plan.immediateInstall) return false;
  if (state.status !== 'downloaded' || !state.canInstall) return false;
  try {
    const updater = await loadUpdater();
    // The explicit install owns the quit. The on-quit handler must not start a second one.
    updater.autoInstallOnAppQuit = false;
    const started = installNow(updater, plan);
    if (!started) {
      updater.autoInstallOnAppQuit = plan.autoInstallOnAppQuit && !sessionEnding;
      return false;
    }
    return true;
  } catch (error) {
    if (updaterInstance) {
      updaterInstance.autoInstallOnAppQuit = plan.autoInstallOnAppQuit && !sessionEnding;
    }
    await reportError(error, UPDATE_COPY.installFailed);
    return false;
  }
}

export async function openUpdateRelease(): Promise<boolean> {
  const url = state.releaseUrl;
  if (!url || !isDesktopDownloadPage(url)) return false;
  await openExternalUrl(url);
  return true;
}
