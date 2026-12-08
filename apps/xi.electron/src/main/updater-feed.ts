import { DESKTOP_DOWNLOAD_PAGE_URL, DESKTOP_UPDATE_FEED_URL } from '../shared/constants.ts';
import type { UpdateDelivery } from '../shared/types.ts';

const STABLE_VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

/**
 * Temporary limit for the current beta builds.
 *
 * macOS artifacts are ad-hoc signed (`identity: '-'` in electron-builder.yml)
 * and are not notarized. Squirrel.Mac cannot install them, so a newer version
 * is only announced and the user installs the DMG from the download page.
 *
 * Set this to `true` after the Developer ID certificate and notarization are
 * in place. Windows is unaffected: it keeps the normal download and install.
 */
export const MACOS_AUTOMATIC_UPDATES = false;

export const UPDATE_COPY = {
  upToDate: 'У вас установлена актуальная версия sovlium',
  checkFailed: 'Не удалось проверить наличие обновлений. Попробуйте ещё раз позже.',
  downloadFailed: 'Не удалось скачать обновление. Попробуйте ещё раз позже.',
  installFailed: 'Не удалось установить обновление. Попробуйте ещё раз позже.',
} as const;

export function stableReleaseVersion(version: unknown): string | null {
  return typeof version === 'string' && STABLE_VERSION.test(version) ? version : null;
}

export function manualUpdateMessage(version: string): string {
  return `Доступна новая версия sovlium ${version}. Пока обновления на Mac устанавливаются вручную.`;
}

/** `latest.yml` on Windows, `latest-mac.yml` on macOS. Both sit in the feed directory. */
export function updateManifestName(platform: 'darwin' | 'win32'): 'latest-mac.yml' | 'latest.yml' {
  return platform === 'darwin' ? 'latest-mac.yml' : 'latest.yml';
}

export function updateFeedUrl(): string {
  return DESKTOP_UPDATE_FEED_URL;
}

/**
 * Windows downloads through electron-updater and installs silently.
 * The NSIS target is per-user (`perMachine: false`), so a normal update does not
 * ask for administrator rights. A directory that Windows protects can still show UAC.
 * macOS installs automatically only after `MACOS_AUTOMATIC_UPDATES` is enabled.
 * Any other platform stays manual so `quitAndInstall()` is not called there.
 */
export function updateDelivery(platform: NodeJS.Platform): UpdateDelivery {
  if (platform === 'win32') return 'auto';
  if (platform === 'darwin' && MACOS_AUTOMATIC_UPDATES) return 'auto';
  return 'manual';
}

export function isDesktopDownloadPage(url: string): boolean {
  return url === DESKTOP_DOWNLOAD_PAGE_URL;
}

function compareStable(left: string, right: string): number {
  const a = STABLE_VERSION.exec(left);
  const b = STABLE_VERSION.exec(right);
  if (!a || !b) return 0;
  for (let index = 1; index <= 3; index += 1) {
    const delta = Number(a[index]) - Number(b[index]);
    if (delta !== 0) return delta;
  }
  return 0;
}

/** True when `candidate` is a newer stable `X.Y.Z` than `current`. */
export function isNewerStableVersion(current: string, candidate: string): boolean {
  if (!STABLE_VERSION.test(current) || !STABLE_VERSION.test(candidate)) return false;
  return compareStable(candidate, current) > 0;
}
