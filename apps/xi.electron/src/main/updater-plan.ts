import type { UpdaterStatus } from '../shared/types.ts';
import { updateDelivery } from './updater-feed.ts';

/** Windows downloads in the background. Only the restart button starts installation. */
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
    autoInstallOnAppQuit: false,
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

export function installNow(
  updater: { quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void },
  plan: UpdaterRuntimePlan,
): boolean {
  if (!plan.immediateInstall) return false;
  updater.quitAndInstall(plan.immediateInstall.isSilent, plan.immediateInstall.isForceRunAfter);
  return true;
}
