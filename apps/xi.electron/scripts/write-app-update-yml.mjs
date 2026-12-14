import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DESKTOP_UPDATE_FEED_URL } from './update-feed-url.mjs';

/**
 * electron-builder writes app-update.yml from the GitHub publisher, which CI
 * still uses to upload the draft release. The installed app must read
 * https://releases.sovlium.ru/desktop/ instead. This hook runs after that
 * write and replaces the file. It does not add publisherName, so unsigned
 * Windows builds keep SHA-512 checks without Authenticode rejection.
 */
export function renderAppUpdateYml(packageName) {
  const cacheDir = `${String(packageName).toLowerCase()}-updater`;
  return [
    'provider: generic',
    `url: ${DESKTOP_UPDATE_FEED_URL}`,
    'channel: latest',
    `updaterCacheDirName: ${cacheDir}`,
    '',
  ].join('\n');
}

/** Keep Authenticode publisher names when Windows signing verification is enabled. */
export function applyExistingPublisherName(yml, existing) {
  const lines = String(existing).split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith('publisherName:'));
  if (start === -1) return yml.endsWith('\n') ? yml : `${yml}\n`;
  const block = [lines[start]];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\s+\S/.test(lines[index] ?? '')) {
      block.push(lines[index]);
      continue;
    }
    break;
  }
  return `${yml.trimEnd()}\n${block.join('\n')}\n`;
}

export async function afterPack(context) {
  const platform = context.electronPlatformName;
  if (platform !== 'darwin' && platform !== 'win32') return;
  const resources = context.packager.getResourcesDir(context.appOutDir);
  const file = path.join(resources, 'app-update.yml');
  let existing = '';
  try {
    existing = readFileSync(file, 'utf8');
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const next = applyExistingPublisherName(
    renderAppUpdateYml(context.packager.appInfo.name),
    existing,
  );
  writeFileSync(file, next);
}

export default afterPack;
