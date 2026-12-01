import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyUpdaterPlan,
  installNow,
  keepsPreparedUpdate,
  shouldInstallOnQuit,
  updaterRuntimePlan,
  versionAnnouncement,
} from './updater-plan.ts';

describe('desktop update plan', () => {
  it('downloads and installs silently on Windows, and leaves macOS manual', () => {
    const windows = updaterRuntimePlan('win32');
    assert.equal(windows.autoDownload, true);
    assert.equal(windows.autoInstallOnAppQuit, true);
    assert.deepEqual(windows.immediateInstall, { isSilent: true, isForceRunAfter: true });

    for (const platform of ['darwin', 'linux'] as const) {
      const plan = updaterRuntimePlan(platform);
      assert.equal(plan.autoDownload, false);
      assert.equal(plan.autoInstallOnAppQuit, false);
      assert.equal(plan.immediateInstall, null);
    }
  });

  it('writes the plan onto an updater and never calls quitAndInstall on macOS', () => {
    const target = { autoDownload: true, autoInstallOnAppQuit: true };
    applyUpdaterPlan(target, updaterRuntimePlan('darwin'));
    assert.equal(target.autoDownload, false);
    assert.equal(target.autoInstallOnAppQuit, false);

    const calls: Array<[boolean | undefined, boolean | undefined]> = [];
    const updater = {
      quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean) {
        calls.push([isSilent, isForceRunAfter]);
      },
    };
    assert.equal(installNow(updater, updaterRuntimePlan('darwin')), false);
    assert.deepEqual(calls, []);

    assert.equal(installNow(updater, updaterRuntimePlan('win32')), true);
    assert.deepEqual(calls, [[true, true]]);
  });

  it('starts a background download on Windows and only announces it on macOS', () => {
    const windows = updaterRuntimePlan('win32');
    const mac = updaterRuntimePlan('darwin');
    assert.equal(versionAnnouncement('not-available', windows), 'download');
    assert.equal(versionAnnouncement('available', mac), 'announce');
    assert.equal(versionAnnouncement('downloading', windows), 'keep');
    assert.equal(versionAnnouncement('downloaded', windows), 'keep');
    assert.equal(versionAnnouncement('downloaded', mac), 'keep');
  });

  it('keeps a download that is already running or ready', () => {
    assert.equal(keepsPreparedUpdate('downloading'), true);
    assert.equal(keepsPreparedUpdate('downloaded'), true);
    assert.equal(keepsPreparedUpdate('available'), false);
    assert.equal(keepsPreparedUpdate('error'), false);
    assert.equal(keepsPreparedUpdate('not-available'), false);
  });

  it('installs on an ordinary quit and skips the end of the Windows session', () => {
    const plan = updaterRuntimePlan('win32');
    assert.equal(shouldInstallOnQuit(plan, false, 0), true);
    assert.equal(shouldInstallOnQuit(plan, true, 0), false);
    assert.equal(shouldInstallOnQuit(plan, false, 1), false);
    assert.equal(shouldInstallOnQuit(updaterRuntimePlan('darwin'), false, 0), false);
  });
});
