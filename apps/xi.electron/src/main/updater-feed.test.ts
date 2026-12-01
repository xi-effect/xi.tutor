import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MACOS_AUTOMATIC_UPDATES,
  UPDATE_COPY,
  isDesktopDownloadPage,
  isNewerStableVersion,
  manualUpdateMessage,
  stableReleaseVersion,
  updateDelivery,
  updateFeedUrl,
  updateManifestName,
} from './updater-feed.ts';

const builderConfig = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../electron-builder.yml'),
  'utf8',
);

describe('desktop update feed', () => {
  it('points electron-updater at the generic releases directory', () => {
    assert.equal(updateFeedUrl(), 'https://releases.sovlium.ru/desktop/');
    assert.equal(updateManifestName('win32'), 'latest.yml');
    assert.equal(updateManifestName('darwin'), 'latest-mac.yml');
  });

  it('keeps GitHub publishing and writes the generic feed into app-update.yml', async () => {
    assert.equal(builderConfig.includes('provider: generic'), false);
    assert.match(builderConfig, /afterPack: scripts\/write-app-update-yml\.mjs/);
    assert.match(builderConfig, /provider: github/);
    assert.match(builderConfig, /releaseType: draft/);
    assert.match(builderConfig, /tagNamePrefix: electron-v/);
    const hookUrl = new URL('../../scripts/write-app-update-yml.mjs', import.meta.url).href;
    const hook = (await import(hookUrl)) as {
      renderAppUpdateYml: (packageName: string) => string;
      applyExistingPublisherName: (yml: string, existing: string) => string;
    };
    const yml = hook.renderAppUpdateYml('xi.electron');
    assert.equal(
      yml,
      [
        'provider: generic',
        `url: ${updateFeedUrl()}`,
        'channel: latest',
        'updaterCacheDirName: xi.electron-updater',
        '',
      ].join('\n'),
    );
    assert.equal(yml.includes('publisherName'), false);
    assert.equal(hook.applyExistingPublisherName(yml, 'provider: github\n'), yml);
    assert.equal(
      hook.applyExistingPublisherName(yml, 'publisherName:\n  - CN=sovlium\n'),
      `${yml.trimEnd()}\npublisherName:\n  - CN=sovlium\n`,
    );
  });

  it('keeps unsigned Windows updates while leaving SHA-512 to electron-updater', () => {
    assert.match(builderConfig, /verifyUpdateCodeSignature: false/);
  });

  it('still builds unsigned macOS apps for Intel and Apple Silicon', () => {
    assert.match(builderConfig, /identity: '-'/);
    assert.match(builderConfig, /hardenedRuntime: false/);
    assert.match(builderConfig, /notarize: false/);
    assert.match(builderConfig, /- arm64/);
    assert.match(builderConfig, /- x64/);
  });

  it('installs automatically on Windows and only announces updates on unsigned macOS', () => {
    assert.equal(MACOS_AUTOMATIC_UPDATES, false);
    assert.equal(updateDelivery('win32'), 'auto');
    assert.equal(updateDelivery('darwin'), 'manual');
    assert.equal(updateDelivery('linux'), 'manual');
  });

  it('opens only the official desktop download page', () => {
    assert.equal(isDesktopDownloadPage('https://sovlium.ru/desktop'), true);
    assert.equal(isDesktopDownloadPage('https://sovlium.ru/desktop/'), false);
    assert.equal(isDesktopDownloadPage('https://sovlium.ru/desktop?file=1'), false);
    assert.equal(isDesktopDownloadPage('https://releases.sovlium.ru/desktop/'), false);
    assert.equal(
      isDesktopDownloadPage('https://github.com/xi-effect/xi.tutor/releases/latest'),
      false,
    );
  });

  it('accepts only a stable X.Y.Z and ignores an older remote version', () => {
    assert.equal(stableReleaseVersion('0.1.9'), '0.1.9');
    assert.equal(stableReleaseVersion('0.1.9-beta.1'), null);
    assert.equal(stableReleaseVersion('latest'), null);
    assert.equal(isNewerStableVersion('0.1.0', '0.1.1'), true);
    assert.equal(isNewerStableVersion('0.1.1', '0.1.1'), false);
    assert.equal(isNewerStableVersion('0.1.1', '0.1.0'), false);
    assert.equal(isNewerStableVersion('0.1.1', '0.1.1-beta.1'), false);
  });

  it('uses the manual macOS copy and the public check error', () => {
    assert.equal(
      manualUpdateMessage('0.1.9'),
      'Доступна новая версия sovlium 0.1.9. Пока обновления на Mac устанавливаются вручную.',
    );
    assert.equal(
      UPDATE_COPY.checkFailed,
      'Не удалось проверить наличие обновлений. Попробуйте ещё раз позже.',
    );
    assert.equal(UPDATE_COPY.upToDate, 'У вас установлена актуальная версия sovlium');
  });
});
