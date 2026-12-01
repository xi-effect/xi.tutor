import type { UpdaterStatus } from '../shared/types.ts';
import { updateDelivery } from './updater-feed.ts';

/**
 * How a downloaded Windows package is installed.
 *
 * electron-updater 6.8 has no install-on-next-launch (`autoInstallEvent` exists
 * only in the 7.0 alpha). The supported path is a silent install when the user
 * quits. The OS session ending is excluded: Windows can kill the installer
 * mid-way, and the cached package stays for the next ordinary quit.
 */
export interface UpdaterRuntimePlan {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  /** Silent install that relaunches. Absent where `quitAndInstall` must not run. */
  immediateInstall: { isSilent: true; isForceRunAfter: true } | null;
}

export function updaterRuntimePlan(platform: NodeJS.Platform): UpdaterRuntimePlan {
  if (updateDelivery(platform) !== 'auto') {
    return { autoDownload: false, autoInstallOnAppQuit: false, immediateInstall: null };
  }
  return {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    immediateInstall: { isSilent: true, isForceRunAfter: true },
  };
}

export function applyUpdaterPlan(
  target: { autoDownload: boolean; autoInstallOnAppQuit: boolean },
  plan: UpdaterRuntimePlan,
): void {
  target.autoDownload = plan.autoDownload;
  target.autoInstallOnAppQuit = plan.autoInstallOnAppQuit;
}

/** A download in flight or a package already in the updater cache is left as it is. */
export function keepsPreparedUpdate(status: UpdaterStatus): boolean {
  return status === 'downloading' || status === 'downloaded';
}

/** What to do when the feed announces a version. A prepared package is not replaced. */
export function versionAnnouncement(
  status: UpdaterStatus,
  plan: UpdaterRuntimePlan,
): 'keep' | 'download' | 'announce' {
  if (keepsPreparedUpdate(status)) return 'keep';
  return plan.autoDownload ? 'download' : 'announce';
}

/**
 * Quit-time install. A non-zero exit and the end of the OS session both skip it.
 * The library also refuses a non-zero exit; this is the same rule, testable here.
 */
export function shouldInstallOnQuit(
  plan: UpdaterRuntimePlan,
  sessionEnding: boolean,
  exitCode: number,
): boolean {
  return plan.autoInstallOnAppQuit && !sessionEnding && exitCode === 0;
}

export function installNow(
  updater: { quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void },
  plan: UpdaterRuntimePlan,
): boolean {
  if (!plan.immediateInstall) return false;
  updater.quitAndInstall(plan.immediateInstall.isSilent, plan.immediateInstall.isForceRunAfter);
  return true;
}
