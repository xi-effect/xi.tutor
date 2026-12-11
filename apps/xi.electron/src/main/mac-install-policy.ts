import path from 'node:path';
import { isNewerStableVersion } from './updater-feed.ts';

export function isMacInstallSource(executable: string, downloads: string): boolean {
  const bundle = path.resolve(executable, '../../..');
  // Local release builds and apps deliberately installed on external volumes keep working.
  return (
    /^\/Volumes\/sovlium(?: [^/]+)?\/[^/]+\.app$/i.test(bundle) ||
    bundle.includes('/AppTranslocation/') ||
    bundle.startsWith(downloads + path.sep)
  );
}

export type InstalledCopy = { bundle: string; version: string };

export function chooseMacInstall(
  executable: string,
  version: string,
  copies: InstalledCopy[],
  hasUserApplications: boolean,
):
  | { kind: 'open'; copy: InstalledCopy }
  | { kind: 'finder'; copy?: InstalledCopy }
  | { kind: 'install' } {
  const newest = copies.reduce<InstalledCopy | undefined>(
    (best, copy) => (!best || isNewerStableVersion(best.version, copy.version) ? copy : best),
    undefined,
  );
  if (newest && !isNewerStableVersion(newest.version, version))
    return { kind: 'open', copy: newest };
  // The mover chooses an Applications folder and keeps the source bundle's name.
  // When either is ambiguous, keep the existing location by using Finder's Replace.
  if (
    (newest && hasUserApplications) ||
    path.basename(path.resolve(executable, '../../..')) !== 'sovlium.app'
  ) {
    return { kind: 'finder', copy: newest };
  }
  return { kind: 'install' };
}
