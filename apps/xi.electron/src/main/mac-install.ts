import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { app, dialog, shell } from 'electron';
import { APP_ID } from '../shared/constants';
import { chooseMacInstall, type InstalledCopy } from './mac-install-policy';
import { stableReleaseVersion } from './updater-feed';

function installedVersion(bundle: string): string | null {
  const plist = path.join(bundle, 'Contents', 'Info.plist');
  if (!existsSync(plist)) return null;
  try {
    const info = JSON.parse(
      execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', plist], {
        encoding: 'utf8',
      }),
    );
    return info.CFBundleIdentifier === APP_ID
      ? stableReleaseVersion(info.CFBundleShortVersionString)
      : null;
  } catch {
    return null;
  }
}

/** A launch from the mounted installer is handled before taking the instance lock:
 * an older running version would otherwise swallow the launch and show its own window. */
export async function handleMacInstallerLaunch(): Promise<void> {
  const name = 'sovlium.app';
  const userApps = path.join(app.getPath('home'), 'Applications');
  const copies: InstalledCopy[] = [];
  for (const folder of ['/Applications', userApps]) {
    const bundle = path.join(folder, name);
    const version = installedVersion(bundle);
    if (version) copies.push({ bundle, version });
  }
  const action = chooseMacInstall(process.execPath, app.getVersion(), copies, existsSync(userApps));
  if (action.kind === 'open') {
    const installed = action.copy;
    const { response } = await dialog.showMessageBox({
      message: `sovlium ${installed.version} уже в папке «Программы»`,
      buttons: ['Открыть установленное приложение', 'Закрыть'],
      cancelId: 1,
    });
    if (response === 0) {
      // Launch the exact executable after this process exits. Launch Services can
      // otherwise activate this mounted copy because both share the same bundle ID.
      app.relaunch({
        execPath: path.join(installed.bundle, 'Contents', 'MacOS', 'sovlium'),
        args: [],
      });
    }
    app.quit();
    return;
  }

  if (action.kind === 'finder') {
    const folder = action.copy ? path.dirname(action.copy.bundle) : '/Applications';
    const { response } = await dialog.showMessageBox({
      message: 'Замените sovlium в папке «Программы»',
      detail: `Завершите открытый sovlium через ⌘Q. Перетащите sovlium.app из скачанного образа в ${folder} и выберите «Заменить».`,
      buttons: ['Показать папку', 'Закрыть'],
      cancelId: 1,
    });
    if (response === 0) await shell.openPath(folder);
    app.quit();
    return;
  }

  const { response } = await dialog.showMessageBox({
    message: `Установить sovlium ${app.getVersion()} в папку «Программы»?`,
    detail: 'Если предыдущая версия открыта, завершите её через ⌘Q перед установкой.',
    buttons: ['Установить', 'Отмена'],
    cancelId: 1,
  });
  if (response === 0) {
    let running = false;
    try {
      if (
        app.moveToApplicationsFolder({
          conflictHandler(conflict) {
            running = conflict === 'existsAndRunning';
            if (running) return false;
            return (
              dialog.showMessageBoxSync({
                message: 'Заменить существующий sovlium в папке «Программы»?',
                buttons: ['Заменить', 'Отмена'],
                cancelId: 1,
              }) === 0
            );
          },
        })
      )
        return; // Electron relaunches the installed copy.
      if (running)
        dialog.showErrorBox(
          'sovlium уже открыт',
          'Завершите установленный sovlium через ⌘Q и снова откройте приложение из образа.',
        );
    } catch (error) {
      console.warn('[xi.electron] install from disk image failed', error);
      dialog.showErrorBox(
        'Не удалось установить sovlium',
        'Перетащите sovlium из образа в «Программы» и при запросе Finder выберите «Заменить».',
      );
    }
  }
  app.quit();
}
