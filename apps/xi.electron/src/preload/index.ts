/// <reference lib="dom" />
import { contextBridge, ipcRenderer } from 'electron';
import { EVENTS, IPC } from '../shared/channels';
import { DESKTOP_DOWNLOAD_PAGE_URL } from '../shared/constants';
import {
  REMOTE_CONTROL_STOP_REASONS,
  UPDATER_STATUSES,
  type ConferenceState,
  type MediaPermissionKind,
  type SlotBounds,
  type LessonRecordingCommand,
  type LessonRecordingPresenceEvent,
  type LessonRecordingStatus,
  type SovliumDesktopAPI,
  type UpdaterState,
  type UpdaterStatus,
} from '../shared/types';

if (process.isMainFrame && location.origin === 'https://app.sovlium.ru') {
  window.addEventListener('online', () => ipcRenderer.send('desktop-web:online'));
  window.addEventListener('sovlium-web-ready', () => ipcRenderer.send('desktop-web:ready'), {
    once: true,
  });
  contextBridge.exposeInMainWorld('__SOVLIUM_WEB_BUILD__', {
    buildId: process.argv.find((arg) => arg.startsWith('--sovlium-web-build='))?.split('=')[1],
    shellVersion: process.argv.find((arg) => arg.startsWith('--sovlium-version='))?.split('=')[1],
  });
}

function nativeOs(): 'macos' | 'windows' | 'linux' | 'unknown' {
  if (process.platform === 'darwin') return 'macos';
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'linux') return 'linux';
  return 'unknown';
}

function surface(): 'main' | 'conference' {
  const arg = process.argv.find((value) => value.startsWith('--sovlium-surface='));
  const value = arg?.slice('--sovlium-surface='.length);
  return value === 'conference' ? 'conference' : 'main';
}

function readUpdaterState(payload: unknown): UpdaterState {
  const record =
    payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const status = UPDATER_STATUSES.includes(record.status as UpdaterStatus)
    ? (record.status as UpdaterStatus)
    : 'error';
  const version =
    typeof record.version === 'string' && /^\d+\.\d+\.\d+$/.test(record.version)
      ? record.version
      : null;
  const percent =
    typeof record.percent === 'number' && Number.isFinite(record.percent)
      ? Math.max(0, Math.min(100, Math.round(record.percent)))
      : null;
  const releaseUrl =
    typeof record.releaseUrl === 'string' && record.releaseUrl === DESKTOP_DOWNLOAD_PAGE_URL
      ? record.releaseUrl
      : null;
  const delivery = record.delivery === 'manual' ? 'manual' : 'auto';
  const message =
    (status === 'error' || status === 'available' || status === 'not-available') &&
    typeof record.message === 'string'
      ? record.message.replace(/\s+/g, ' ').trim().slice(0, 180)
      : null;
  return {
    status,
    version,
    percent,
    releaseUrl,
    canInstall: delivery === 'auto' && record.canInstall === true && status === 'downloaded',
    delivery,
    message,
  };
}

function readRecordingCommand(payload: unknown): LessonRecordingCommand | null {
  const record =
    payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  if (!record) return null;
  if (record.action === 'stop') return { action: 'stop' };
  if (
    record.action === 'start' &&
    typeof record.fileId === 'string' &&
    typeof record.sourceId === 'string'
  ) {
    return {
      action: 'start',
      fileId: record.fileId,
      sourceId: record.sourceId,
      audioSourceId: typeof record.audioSourceId === 'string' ? record.audioSourceId : '',
      mimeType: typeof record.mimeType === 'string' ? record.mimeType : '',
    };
  }
  return null;
}

function readRecordingStatus(payload: unknown): LessonRecordingStatus | null {
  const record =
    payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  if (!record) return null;
  if (record.phase === 'recording' && typeof record.startedAt === 'number') {
    return { phase: 'recording', startedAt: record.startedAt };
  }
  if (record.phase === 'saved') {
    return {
      phase: 'saved',
      sizeBytes: typeof record.sizeBytes === 'number' ? record.sizeBytes : 0,
      format: typeof record.format === 'string' ? record.format : 'webm',
      filename: typeof record.filename === 'string' ? record.filename : '',
      ...(typeof record.fileId === 'string' ? { fileId: record.fileId } : {}),
      ...(typeof record.folder === 'string' ? { folder: record.folder } : {}),
      ...(record.webmPreparation === 'seekable' || record.webmPreparation === 'original'
        ? { webmPreparation: record.webmPreparation }
        : {}),
    };
  }
  if (record.phase === 'error' && typeof record.reason === 'string') {
    return {
      phase: 'error',
      reason: record.reason,
      ...(typeof record.fileId === 'string' &&
      typeof record.filename === 'string' &&
      typeof record.folder === 'string'
        ? { fileId: record.fileId, filename: record.filename, folder: record.folder }
        : {}),
    };
  }
  if (record.phase === 'idle') return { phase: 'idle' };
  return null;
}

function readRecordingPresence(payload: unknown): LessonRecordingPresenceEvent | null {
  const record =
    payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  if (!record || typeof record.active !== 'boolean') return null;
  return {
    active: record.active,
    startedAt: record.active && typeof record.startedAt === 'number' ? record.startedAt : null,
  };
}

function subscribe(channel: string, handler: (payload: unknown) => void): () => void {
  const listener = (_event: unknown, payload: unknown) => handler(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: SovliumDesktopAPI = {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC.appGetInfo),
    getPlatform: () => ipcRenderer.invoke(IPC.appGetPlatform),
    getVersion: async () => {
      const info = await ipcRenderer.invoke(IPC.appGetInfo);
      return info.version;
    },
  },
  window: {
    minimize: () => ipcRenderer.invoke(IPC.windowMinimize),
    maximize: () => ipcRenderer.invoke(IPC.windowMaximize),
    close: () => ipcRenderer.invoke(IPC.windowClose),
    focus: () => ipcRenderer.invoke(IPC.windowFocus),
    unminimize: () => ipcRenderer.invoke(IPC.windowUnminimize),
    isMinimized: () => ipcRenderer.invoke(IPC.windowIsMinimized),
    setTitle: (title: string) => ipcRenderer.invoke(IPC.windowSetTitle, title),
    resizeCallOverlay: (size) => ipcRenderer.invoke(IPC.windowResizeCallOverlay, size),
    onFocusChanged: (handler) =>
      subscribe(EVENTS.windowFocus, (payload) => handler(Boolean(payload))),
  },
  conference: {
    start: (input) => ipcRenderer.invoke(IPC.conferenceStart, input),
    leave: () => ipcRenderer.invoke(IPC.conferenceLeave),
    setSlotBounds: (bounds: SlotBounds | null) =>
      ipcRenderer.invoke(IPC.conferenceSetSlotBounds, bounds),
    enterFloatingMode: (size) => ipcRenderer.invoke(IPC.conferenceEnterFloating, size),
    exitFloatingMode: () => ipcRenderer.invoke(IPC.conferenceExitFloating),
    resizeFloating: (size) => ipcRenderer.invoke(IPC.conferenceResizeFloating, size),
    getState: () => ipcRenderer.invoke(IPC.conferenceGetState),
    notifyEnded: () => ipcRenderer.invoke(IPC.conferenceEnded),
    onStateChanged: (handler) =>
      subscribe(EVENTS.conferenceState, (payload) => handler(payload as ConferenceState)),
  },
  screenShare: {
    openControls: () => ipcRenderer.invoke(IPC.screenShareOpenControls),
    closeControls: () => ipcRenderer.invoke(IPC.screenShareCloseControls),
    focusMain: () => ipcRenderer.invoke(IPC.screenShareFocusMain),
    requestStop: () => ipcRenderer.invoke(IPC.screenShareRequestStop),
    onStop: (handler) => subscribe(EVENTS.shareOverlayStop, () => handler()),
    onAnnotation: (handler) => subscribe(EVENTS.shareAnnotation, handler),
    listSources: () => ipcRenderer.invoke(IPC.screenShareListSources),
    selectSource: (id) => ipcRenderer.invoke(IPC.screenShareSelectSource, id),
    layoutAnnotations: (capture) => ipcRenderer.invoke(IPC.screenShareLayoutAnnotations, capture),
    setAnnotationDrawing: (enabled) =>
      ipcRenderer.invoke(IPC.screenShareSetAnnotationDrawing, enabled),
    setToolbarSize: (size) => ipcRenderer.invoke(IPC.screenShareSetToolbarHeight, size),
  },
  remoteControl: {
    status: () => ipcRenderer.invoke(IPC.remoteControlStatus),
    requestAccess: () => ipcRenderer.invoke(IPC.remoteControlRequestAccess),
    setActive: (enabled, heldOnRenew) =>
      ipcRenderer.invoke(IPC.remoteControlSetActive, enabled, heldOnRenew),
    input: (event) => ipcRenderer.send(IPC.remoteControlInput, event),
    releaseAll: () => ipcRenderer.send(IPC.remoteControlReleaseAll),
    onStopped: (handler) =>
      subscribe(EVENTS.remoteControlStopped, (payload) => {
        const reason = REMOTE_CONTROL_STOP_REASONS.find((item) => item === payload);
        if (reason) handler(reason);
      }),
  },
  files: {
    save: (request) => ipcRenderer.invoke(IPC.filesSave, request),
  },
  recording: {
    armSystemAudio: () => ipcRenderer.invoke(IPC.recordingArmSystemAudio),
    open: (input) => ipcRenderer.invoke(IPC.recordingOpen, input),
    write: (input) => ipcRenderer.invoke(IPC.recordingWrite, input),
    close: (input) => ipcRenderer.invoke(IPC.recordingClose, input),
    reveal: (input) => ipcRenderer.invoke(IPC.recordingReveal, input),
    discard: (input) => ipcRenderer.invoke(IPC.recordingDiscard, input),
    requestStop: () => ipcRenderer.invoke(IPC.recordingRequestStop),
    reportStatus: (status) => ipcRenderer.invoke(IPC.recordingReportStatus, status),
    reportPresence: (presence) => ipcRenderer.invoke(IPC.recordingReportPresence, presence),
    onCommand: (handler) =>
      subscribe(EVENTS.recordingCommand, (payload) => {
        const command = readRecordingCommand(payload);
        if (command) handler(command);
      }),
    onStatus: (handler) =>
      subscribe(EVENTS.recordingStatus, (payload) => {
        const status = readRecordingStatus(payload);
        if (status) handler(status);
      }),
    onPresence: (handler) =>
      subscribe(EVENTS.recordingPresence, (payload) => {
        const presence = readRecordingPresence(payload);
        if (presence) handler(presence);
      }),
  },
  notifications: {
    status: () => ipcRenderer.invoke(IPC.notificationsStatus),
    request: () => ipcRenderer.invoke(IPC.notificationsRequest),
    show: (input) => ipcRenderer.invoke(IPC.notificationsShow, input),
    onClicked: (handler) =>
      subscribe(EVENTS.notificationClick, (payload) => handler(String(payload ?? ''))),
  },
  clipboard: {
    writeText: (text) => ipcRenderer.invoke(IPC.clipboardWriteText, text),
    readText: () => ipcRenderer.invoke(IPC.clipboardReadText),
    writeHtml: (html, text) => ipcRenderer.invoke(IPC.clipboardWriteHtml, { html, text }),
    readHtml: () => ipcRenderer.invoke(IPC.clipboardReadHtml),
  },
  power: {
    setDisplaySleepBlocked: (enabled) =>
      ipcRenderer.invoke(IPC.powerSetDisplaySleepBlocked, enabled),
  },
  external: {
    openUrl: (url: string) => ipcRenderer.invoke(IPC.externalOpenUrl, url),
  },
  permissions: {
    status: (kind: MediaPermissionKind) => ipcRenderer.invoke(IPC.permissionsStatus, kind),
    request: (kind: MediaPermissionKind) => ipcRenderer.invoke(IPC.permissionsRequest, kind),
  },
  theme: {
    get: () => ipcRenderer.invoke(IPC.themeGet),
    set: (theme) => ipcRenderer.invoke(IPC.themeSet, theme),
  },
  updater: {
    getState: async () => readUpdaterState(await ipcRenderer.invoke(IPC.updaterGetState)),
    onState: (handler) =>
      subscribe(EVENTS.updaterState, (payload) => handler(readUpdaterState(payload))),
    onStateChanged: (handler) =>
      subscribe(EVENTS.updaterState, (payload) => handler(readUpdaterState(payload))),
    check: async () => readUpdaterState(await ipcRenderer.invoke(IPC.updaterCheck)),
    download: () => ipcRenderer.invoke(IPC.updaterDownload),
    install: () => ipcRenderer.invoke(IPC.updaterInstall),
    openRelease: () => ipcRenderer.invoke(IPC.updaterOpenRelease),
  },
  shortcuts: {
    sync: (entries) => ipcRenderer.invoke(IPC.shortcutsSync, { entries }),
    onFired: (handler) =>
      subscribe(EVENTS.shortcutFired, (payload) => {
        if (typeof payload === 'string' && /^[a-z][a-zA-Z0-9.]{0,80}$/.test(payload)) {
          handler(payload);
        }
      }),
  },
  events: {
    subscribe,
    onDeepLink: (handler) => subscribe(EVENTS.deepLink, (payload) => handler(String(payload))),
  },
};

contextBridge.exposeInMainWorld('sovliumDesktop', api);
contextBridge.exposeInMainWorld('__SOVLIUM_NATIVE__', true);
contextBridge.exposeInMainWorld('__SOVLIUM_ELECTRON__', true);
contextBridge.exposeInMainWorld('__SOVLIUM_NATIVE_OS__', nativeOs());
contextBridge.exposeInMainWorld('__SOVLIUM_ELECTRON_SURFACE__', surface());
