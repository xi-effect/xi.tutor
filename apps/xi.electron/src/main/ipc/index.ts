import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs/promises';
import { EVENTS, IPC } from '../../shared/channels';
import type { MediaPermissionKind, SlotBounds } from '../../shared/types';
import type { ConferenceController } from '../conference/controller';
import { API_VERSION } from '../../web-update/manifest.mjs';
import { PRODUCT_NAME } from '../../shared/constants';
import { openExternalUrl } from '../navigation';
import { getMediaPermissionStatus, requestMediaPermission } from '../permissions';
import { getShellTheme, setShellTheme } from '../theme';
import { broadcastShareOverlayStop, hideShareOverlayWindow } from '../windows/share-overlay-window';
import { showMainWindow } from '../windows/main-window';
import { resizeCallOverlay } from '../call-pip';
import {
  layoutShareAnnotations,
  setShareAnnotationDrawing,
  setShareToolbarSize,
} from '../share-annotations';
import { listShareSources, selectShareSource } from '../share-sources';
import {
  injectRemoteInput,
  releaseRemoteInput,
  remoteControlStatus,
  requestRemoteControlAccess,
  setRemoteControlActive,
} from '../remote-control';
import { asBoolean, asNumber, asRecord, asString, assertTrustedSender } from './validate';
import {
  getNativeNotificationPermission,
  requestNativeNotificationPermission,
  showNativeNotification,
} from '../notifications';
import {
  readClipboardHtml,
  readClipboardText,
  writeClipboardHtml,
  writeClipboardText,
} from '../clipboard';
import { setDisplaySleepBlocked } from '../power';
import { sendToRenderer } from '../send';
import { getBuildSha } from '../build-info';
import {
  checkForUpdates,
  downloadAvailableUpdate,
  getUpdaterState,
  installDownloadedUpdate,
  openUpdateRelease,
} from '../updater';
import {
  armLessonSystemAudio,
  closeLessonRecording,
  discardLessonRecording,
  openLessonRecording,
  reportLessonRecordingPresence,
  reportLessonRecordingStatus,
  requestLessonRecordingStop,
  revealLessonRecording,
  writeLessonRecording,
} from '../lesson-recording';
import { syncGlobalShortcuts } from '../shortcuts';

function nativeOs(): 'macos' | 'windows' | 'linux' | 'unknown' {
  if (process.platform === 'darwin') return 'macos';
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'linux') return 'linux';
  return 'unknown';
}

function parseBounds(value: unknown): SlotBounds | null {
  if (value === null) return null;
  const record = asRecord(value);
  const width = asNumber(record.width);
  const height = asNumber(record.height);
  if (width <= 0 || height <= 0) return null;
  return {
    x: asNumber(record.x),
    y: asNumber(record.y),
    width,
    height,
  };
}

export function registerIpc(options: {
  getMainWindow: () => BrowserWindow | null;
  conference: ConferenceController;
}): void {
  const { getMainWindow, conference } = options;

  const handle = (
    channel: string,
    listener: (
      event: Electron.IpcMainInvokeEvent,
      ...args: unknown[]
    ) => unknown | Promise<unknown>,
  ) => {
    ipcMain.handle(channel, async (event, ...args) => {
      assertTrustedSender(event, channel);
      return listener(event, ...args);
    });
  };

  handle(IPC.appGetInfo, async () => ({
    name: PRODUCT_NAME,
    version: app.getVersion(),
    build: getBuildSha(),
    nativeApiVersion: API_VERSION,
    platform: nativeOs(),
    isDebug: !app.isPackaged,
  }));

  handle(IPC.appGetPlatform, async () => nativeOs());

  handle(IPC.windowMinimize, async () => {
    getMainWindow()?.minimize();
  });

  handle(IPC.windowMaximize, async () => {
    const window = getMainWindow();
    if (!window) return;
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
  });

  handle(IPC.windowClose, async () => {
    getMainWindow()?.close();
  });

  handle(IPC.windowFocus, async () => {
    showMainWindow(getMainWindow());
  });

  handle(IPC.windowUnminimize, async () => {
    const window = getMainWindow();
    if (window?.isMinimized()) window.restore();
  });

  handle(IPC.windowIsMinimized, async () => Boolean(getMainWindow()?.isMinimized()));

  handle(IPC.windowSetTitle, async (_event, title) => {
    const next = asString(title, PRODUCT_NAME);
    getMainWindow()?.setTitle(next);
  });

  handle(IPC.windowResizeCallOverlay, async (_event, size) => {
    const record = asRecord(size);
    resizeCallOverlay(asNumber(record.width), asNumber(record.height));
  });

  handle(IPC.conferenceStart, async (_event, input) => {
    const classroomId = asString(asRecord(input).classroomId);
    return conference.start(classroomId);
  });

  handle(IPC.conferenceLeave, async () => {
    await conference.leave();
  });

  handle(IPC.conferenceSetSlotBounds, async (_event, bounds) => {
    conference.setSlotBounds(parseBounds(bounds));
  });

  handle(IPC.conferenceEnterFloating, async (_event, size) => {
    const record = asRecord(size);
    return conference.enterFloatingMode({
      width: asNumber(record.width, 380),
      height: asNumber(record.height, 280),
    });
  });

  handle(IPC.conferenceExitFloating, async () => {
    await conference.exitFloatingMode();
  });

  handle(IPC.conferenceResizeFloating, async (_event, size) => {
    const record = asRecord(size);
    return conference.resizeFloating({
      width: asNumber(record.width, 380),
      height: asNumber(record.height, 280),
    });
  });

  handle(IPC.conferenceGetState, async () => conference.getState());

  handle(IPC.conferenceEnded, async () => {
    await conference.leave();
  });

  handle(IPC.screenShareOpenControls, async () => {
    // Electron: a second always-on-top overlay with content protection looks
    // like the macOS desktop/Dock bleeding through the call window.
  });

  handle(IPC.screenShareCloseControls, async () => {
    hideShareOverlayWindow();
  });

  handle(IPC.screenShareFocusMain, async () => {
    showMainWindow(getMainWindow());
  });

  handle(IPC.screenShareRequestStop, async () => {
    broadcastShareOverlayStop();
  });

  handle(IPC.screenShareListSources, async () => listShareSources());

  handle(IPC.screenShareSelectSource, async (_event, id) => {
    selectShareSource(asString(id) || null);
  });

  handle(IPC.screenShareLayoutAnnotations, async (event, capture) => {
    const record = capture === null || capture === undefined ? null : asRecord(capture);
    const width = record ? asNumber(record.width) : 0;
    const height = record ? asNumber(record.height) : 0;
    layoutShareAnnotations(
      width > 0 && height > 0 ? { width, height } : null,
      BrowserWindow.fromWebContents(event.sender),
    );
  });

  handle(IPC.screenShareSetAnnotationDrawing, async (_event, enabled) => {
    setShareAnnotationDrawing(asBoolean(enabled));
  });

  handle(IPC.screenShareSetToolbarHeight, async (_event, size) => {
    const record = asRecord(size);
    setShareToolbarSize(asNumber(record.width), asNumber(record.height), asNumber(record.serial));
  });

  /**
   * Input injection is reachable only from the top frame of a window that can
   * host the call: popups and embedded frames of the same origin are refused.
   */
  const isCallSurface = (event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent): boolean => {
    const sender = event.sender;
    if (event.senderFrame !== sender.mainFrame) return false;
    const main = getMainWindow();
    if (main && !main.isDestroyed() && main.webContents === sender) return true;
    return conference.ownsWebContents(sender);
  };

  handle(IPC.remoteControlStatus, async (event) => {
    if (!isCallSurface(event))
      return { supported: false, trusted: false, display: 'none' as const };
    return remoteControlStatus();
  });

  handle(IPC.remoteControlRequestAccess, async (event) => {
    if (!isCallSurface(event))
      return { supported: false, trusted: false, display: 'none' as const };
    return requestRemoteControlAccess();
  });

  handle(IPC.remoteControlSetActive, async (event, enabled, heldOnRenew) => {
    if (!isCallSurface(event)) return { active: false, stopShortcut: null };
    return setRemoteControlActive(
      event.sender,
      asBoolean(enabled),
      typeof heldOnRenew === 'boolean' ? heldOnRenew : undefined,
    );
  });

  // Fire-and-forget: pointer moves arrive at display refresh rate.
  const onRemoteControl = (
    channel: string,
    listener: (sender: Electron.WebContents, payload: unknown) => void,
  ) => {
    ipcMain.on(channel, (event, payload) => {
      try {
        assertTrustedSender(event, channel);
      } catch (error) {
        console.warn(error);
        return;
      }
      if (isCallSurface(event)) listener(event.sender, payload);
    });
  };

  onRemoteControl(IPC.remoteControlInput, injectRemoteInput);
  onRemoteControl(IPC.remoteControlReleaseAll, releaseRemoteInput);

  handle(IPC.filesSave, async (event, input) => {
    const record = asRecord(input);
    const defaultName = asString(record.defaultName, 'download');
    const contentsBase64 = asString(record.contentsBase64);
    if (!contentsBase64) return false;
    const window = BrowserWindow.fromWebContents(event.sender) ?? getMainWindow();
    const result = window
      ? await dialog.showSaveDialog(window, { defaultPath: defaultName })
      : await dialog.showSaveDialog({ defaultPath: defaultName });
    if (result.canceled || !result.filePath) return false;
    await fs.writeFile(result.filePath, Buffer.from(contentsBase64, 'base64'));
    return true;
  });

  handle(IPC.externalOpenUrl, async (_event, url) => {
    await openExternalUrl(asString(url));
  });

  handle(IPC.permissionsStatus, async (_event, kind) => {
    return getMediaPermissionStatus(asString(kind) as MediaPermissionKind);
  });

  handle(IPC.permissionsRequest, async (_event, kind) => {
    return requestMediaPermission(asString(kind) as MediaPermissionKind);
  });

  handle(IPC.themeGet, async () => getShellTheme());

  handle(IPC.themeSet, async (_event, theme) => {
    const next = asString(theme) === 'dark' ? 'dark' : 'light';
    setShellTheme(next);
  });

  handle(IPC.notificationsStatus, async () => getNativeNotificationPermission());

  handle(IPC.notificationsRequest, async () => requestNativeNotificationPermission());

  handle(IPC.notificationsShow, async (_event, input) => {
    const record = asRecord(input);
    const title = asString(record.title);
    const body = asString(record.body);
    if (!title && !body) return false;
    return showNativeNotification(
      { title, body, url: asString(record.url) || undefined },
      (url) => {
        const window = getMainWindow();
        showMainWindow(window);
        sendToRenderer(window?.webContents, EVENTS.notificationClick, url);
      },
    );
  });

  handle(IPC.clipboardWriteText, async (_event, text) => {
    writeClipboardText(asString(text));
  });

  handle(IPC.clipboardReadText, async () => readClipboardText());

  handle(IPC.clipboardWriteHtml, async (_event, input) => {
    const record = asRecord(input);
    writeClipboardHtml(asString(record.html), asString(record.text));
  });

  handle(IPC.clipboardReadHtml, async () => readClipboardHtml());

  handle(IPC.powerSetDisplaySleepBlocked, async (event, enabled) => {
    const inCall = asBoolean(enabled);
    event.sender.setBackgroundThrottling(!inCall);
    setDisplaySleepBlocked(inCall);
  });

  handle(IPC.updaterGetState, async () => getUpdaterState());

  handle(IPC.updaterCheck, async () => checkForUpdates());

  handle(IPC.updaterDownload, async () => downloadAvailableUpdate());

  handle(IPC.updaterInstall, async () => installDownloadedUpdate());

  handle(IPC.updaterOpenRelease, async () => openUpdateRelease());

  handle(IPC.recordingArmSystemAudio, async () => {
    armLessonSystemAudio();
  });

  handle(IPC.recordingOpen, async (event, input) =>
    openLessonRecording(event, input, { getMainWindow, conference }),
  );

  handle(IPC.recordingWrite, async (event, input) => writeLessonRecording(event, input));

  handle(IPC.recordingClose, async (event, input) => closeLessonRecording(event, input));

  handle(IPC.recordingReveal, async (event, input) =>
    revealLessonRecording(event, input, getMainWindow),
  );

  handle(IPC.recordingDiscard, async (event, input) => discardLessonRecording(event, input));

  handle(IPC.recordingRequestStop, async (event) =>
    requestLessonRecordingStop(event, conference, getMainWindow),
  );

  handle(IPC.recordingReportStatus, async (event, input) => {
    reportLessonRecordingStatus(event, input, getMainWindow, conference);
  });

  handle(IPC.recordingReportPresence, async (event, input) => {
    reportLessonRecordingPresence(event, input, getMainWindow, conference);
  });

  handle(IPC.shortcutsSync, async (event, input) => {
    const record = asRecord(input);
    return syncGlobalShortcuts(event.sender, record.entries);
  });
}
