import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chooseMacInstall, isMacInstallSource } from './mac-install-policy.ts';

const executable = '/Volumes/sovlium 0.2.5-arm64/sovlium.app/Contents/MacOS/sovlium';
const system = { bundle: '/Applications/sovlium.app', version: '0.2.4' };
const user = { bundle: '/Users/tutor/Applications/sovlium.app', version: '0.2.6' };

describe('macOS installer', () => {
  it('recognizes the mounted DMG, Downloads and translocation while allowing installed and development copies to start normally', () => {
    const from = (base: string) =>
      isMacInstallSource(base + '/sovlium.app/Contents/MacOS/sovlium', '/Users/tutor/Downloads');
    assert.equal(from('/Volumes/sovlium 0.2.5-arm64'), true);
    assert.equal(from('/private/var/folders/abc/AppTranslocation/X/d'), true);
    assert.equal(from('/Users/tutor/Downloads'), true);
    for (const dir of [
      '/Applications',
      '/Users/tutor/Applications',
      '/Volumes/Data/Applications',
      '/repo/release/mac-arm64',
    ])
      assert.equal(from(dir), false);
  });

  it('opens the same or newer installed version', () => {
    assert.deepEqual(chooseMacInstall(executable, '0.2.4', [system], false), {
      kind: 'open',
      copy: system,
    });
    assert.deepEqual(chooseMacInstall(executable, '0.2.5', [system, user], true), {
      kind: 'open',
      copy: user,
    });
  });

  it('installs a fresh or newer release and preserves the exact destination on ambiguous upgrades', () => {
    assert.deepEqual(chooseMacInstall(executable, '0.2.5', [], true), { kind: 'install' });
    assert.deepEqual(chooseMacInstall(executable, '0.2.5', [system], false), { kind: 'install' });
    assert.deepEqual(chooseMacInstall(executable, '0.2.5', [system], true), {
      kind: 'finder',
      copy: system,
    });
    assert.equal(
      chooseMacInstall(executable.replace('sovlium.app', 'sovlium 2.app'), '0.2.5', [], false).kind,
      'finder',
    );
  });
});
