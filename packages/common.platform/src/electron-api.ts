export type NativeOs = 'macos' | 'windows' | 'linux' | 'ios' | 'android' | 'unknown';
export type ConferencePresentation = 'hidden' | 'inline' | 'floating';

export interface AppInfo {
  nativeApiVersion?: number;
  name: string;
  version: string;
  /** Short git SHA baked in at build time, or `dev`. */
  build: string;
  platform: NativeOs;
  isDebug: boolean;
}

export interface SlotBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ShareSource {
  id: string;
  name: string;
  kind: 'screen' | 'window';
  displayId: string | null;
  /** data: URL, empty when the OS returned no preview. */
  thumbnail: string;
  appIcon: string | null;
}

/** Pixel size of the captured screen-share track; used to find the shared display. */
export interface ShareCaptureSize {
  width: number;
  height: number;
}

export type RemoteMouseButton = 'left' | 'right' | 'middle';
/** Platform of the controlling participant: the shortcut key is Cmd there, Ctrl elsewhere. */
export type RemoteOrigin = 'mac' | 'other';

export interface RemoteModifiers {
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
}

/** Remote-control input; `x`/`y` are 0..1 across the shared display. */
export type RemoteInput =
  | { type: 'move'; x: number; y: number }
  | {
      type: 'button';
      x: number;
      y: number;
      button: RemoteMouseButton;
      down: boolean;
      clicks: number;
      mods: RemoteModifiers;
      origin: RemoteOrigin;
    }
  | { type: 'wheel'; dx: number; dy: number; mods: RemoteModifiers; origin: RemoteOrigin }
  | { type: 'text'; text: string }
  | { type: 'key'; key: string; mods: RemoteModifiers; origin: RemoteOrigin };

/**
 * Whether the shared screen can be driven:
 * `none` — no whole screen is shared; `unknown` — it cannot be told apart from
 * another display; `unreachable` — the native module cannot click on it.
 */
export type RemoteControlDisplay = 'ok' | 'none' | 'unknown' | 'unreachable';

export interface RemoteControlStatus {
  /** Input injection is available on this OS and the native module loaded. */
  supported: boolean;
  /** macOS Accessibility permission; always `true` elsewhere. */
  trusted: boolean;
  display: RemoteControlDisplay;
}

export interface RemoteControlActivation {
  /** `false` when the shell refused: no permission, no display, or another window holds control. */
  active: boolean;
  /** Label of the system-wide shortcut that stops control, when it could be registered. */
  stopShortcut: string | null;
}

/** Why the shell itself stopped injecting input. */
export type RemoteControlStopReason =
  'shortcut' | 'expired' | 'display' | 'permission' | 'input-error';

export interface ConferenceState {
  active: boolean;
  classroomId: string | null;
  presentation: ConferencePresentation;
  floating: boolean;
}

export interface SaveFileRequest {
  defaultName: string;
  contentsBase64: string;
}

export type LessonRecordingOpenResult =
  { fileId: string } | { error: 'cancelled' | 'conference_unavailable' };

export interface LessonRecordingOpenRequest {
  defaultName: string;
  mimeType: string;
}

export type LessonRecordingCommand =
  | {
      action: 'start';
      fileId: string;
      sourceId: string;
      /** Источник экрана для системного звука. Пустая строка — звук только из окна. */
      audioSourceId: string;
      mimeType: string;
    }
  | { action: 'stop' };

export type LessonRecordingStatus =
  | { phase: 'recording'; startedAt: number }
  | {
      phase: 'saved';
      sizeBytes: number;
      format: string;
      filename: string;
      fileId?: string;
      folder?: string;
      webmPreparation?: 'seekable' | 'original';
    }
  | {
      phase: 'error';
      reason: string;
      /** Main adds the file details only when a nonempty partial recording was found. */
      fileId?: string;
      filename?: string;
      folder?: string;
    }
  | { phase: 'idle' };

export interface LessonRecordingPresenceEvent {
  active: boolean;
  startedAt: number | null;
}

export type MediaPermissionKind = 'camera' | 'microphone' | 'screen';
export type MediaPermissionStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ShellTheme = 'light' | 'dark';
export type DesktopNotificationPermission = 'granted' | 'denied' | 'default';

export type UpdaterStatus =
  'checking' | 'available' | 'downloading' | 'downloaded' | 'not-available' | 'error';

/** `auto` downloads and installs. `manual` only opens the download page. */
export type UpdateDelivery = 'auto' | 'manual';

/** Safe updater snapshot from the Electron main process. */
export interface UpdaterState {
  status: UpdaterStatus;
  version: string | null;
  percent: number | null;
  releaseUrl: string | null;
  /** The package is downloaded and quitAndInstall is allowed. */
  canInstall: boolean;
  /** How this platform installs a detected update. */
  delivery: UpdateDelivery;
  message: string | null;
}

export interface SovliumDesktopAPI {
  app: {
    getInfo(): Promise<AppInfo>;
    getPlatform(): Promise<NativeOs>;
    getVersion(): Promise<string>;
  };
  window: {
    minimize(): Promise<void>;
    maximize(): Promise<void>;
    close(): Promise<void>;
    focus(): Promise<void>;
    unminimize(): Promise<void>;
    isMinimized(): Promise<boolean>;
    setTitle(title: string): Promise<void>;
    onFocusChanged(handler: (focused: boolean) => void): () => void;
    /** CompactView grows the always-on-top call window through this, not `resizeTo`. */
    resizeCallOverlay(size: { width: number; height: number }): Promise<void>;
  };
  conference: {
    start(input: { classroomId: string }): Promise<ConferenceState>;
    leave(): Promise<void>;
    setSlotBounds(bounds: SlotBounds | null): Promise<void>;
    enterFloatingMode(size?: {
      width: number;
      height: number;
    }): Promise<{ width: number; height: number }>;
    exitFloatingMode(): Promise<void>;
    resizeFloating(size: {
      width: number;
      height: number;
    }): Promise<{ width: number; height: number }>;
    getState(): Promise<ConferenceState>;
    notifyEnded(): Promise<void>;
    onStateChanged(handler: (state: ConferenceState) => void): () => void;
  };
  screenShare: {
    openControls(): Promise<void>;
    closeControls(): Promise<void>;
    focusMain(): Promise<void>;
    requestStop(): Promise<void>;
    onStop(handler: () => void): () => void;
    onAnnotation(handler: (payload: unknown) => void): () => void;
    listSources(): Promise<ShareSource[]>;
    selectSource(id: string | null): Promise<void>;
    layoutAnnotations(capture: ShareCaptureSize | null): Promise<void>;
    setAnnotationDrawing(enabled: boolean): Promise<void>;
    setToolbarSize(size: { width: number; height: number; serial?: number }): Promise<void>;
  };
  remoteControl: {
    status(): Promise<RemoteControlStatus>;
    requestAccess(): Promise<RemoteControlStatus>;
    /**
     * `true` starts injection or renews its lease: the shell stops on its own
     * unless this is repeated every few seconds. `false` stops at once.
     */
    setActive(enabled: boolean, heldOnRenew?: boolean): Promise<RemoteControlActivation>;
    input(event: RemoteInput): void;
    /** Lifts held buttons and modifiers without ending control. */
    releaseAll(): void;
    onStopped(handler: (reason: RemoteControlStopReason) => void): () => void;
  };
  files: {
    save(request: SaveFileRequest): Promise<boolean>;
  };
  recording: {
    armSystemAudio(): Promise<void>;
    open(input: LessonRecordingOpenRequest): Promise<LessonRecordingOpenResult>;
    write(input: { fileId: string; bytes: Uint8Array }): Promise<boolean>;
    close(input: { fileId: string; durationMs?: number }): Promise<{
      sizeBytes: number;
      filename?: string;
      webmPreparation?: 'seekable' | 'original';
    } | null>;
    reveal?(input: { fileId: string }): Promise<boolean>;
    discard(input: { fileId: string }): Promise<void>;
    requestStop(): Promise<void>;
    reportStatus(status: LessonRecordingStatus): Promise<void>;
    reportPresence(presence: LessonRecordingPresenceEvent): Promise<void>;
    onCommand(handler: (command: LessonRecordingCommand) => void): () => void;
    onStatus(handler: (status: LessonRecordingStatus) => void): () => void;
    onPresence(handler: (presence: LessonRecordingPresenceEvent) => void): () => void;
  };
  notifications: {
    status(): Promise<DesktopNotificationPermission>;
    request(): Promise<DesktopNotificationPermission>;
    show(input: { title: string; body: string; url?: string }): Promise<boolean>;
    onClicked(handler: (url: string) => void): () => void;
  };
  clipboard: {
    writeText(text: string): Promise<void>;
    readText(): Promise<string>;
    writeHtml(html: string, text: string): Promise<void>;
    readHtml(): Promise<string>;
  };
  power: {
    setDisplaySleepBlocked(enabled: boolean): Promise<void>;
  };
  external: {
    openUrl(url: string): Promise<void>;
  };
  permissions: {
    status(kind: MediaPermissionKind): Promise<MediaPermissionStatus>;
    request(kind: MediaPermissionKind): Promise<MediaPermissionStatus>;
  };
  theme: {
    get(): Promise<ShellTheme>;
    set(theme: ShellTheme): Promise<void>;
  };
  updater: {
    getState(): Promise<UpdaterState>;
    onState(handler: (state: UpdaterState) => void): () => void;
    onStateChanged(handler: (state: UpdaterState) => void): () => void;
    check(): Promise<UpdaterState>;
    /** Download the detected update. No-op unless status is `available`. */
    download(): Promise<boolean>;
    /** Silently install the downloaded update and relaunch. No-op unless `canInstall`. */
    install(): Promise<boolean>;
    /** Open the official desktop download page for a manual update. */
    openRelease(): Promise<boolean>;
  };
  shortcuts?: {
    sync(
      entries: Array<{ actionId: string; accelerator: string }>,
    ): Promise<{ entries: Array<{ actionId: string; accelerator: string; ok: boolean }> }>;
    onFired(handler: (actionId: string) => void): () => void;
  };
  events: {
    subscribe(channel: string, handler: (payload: unknown) => void): () => void;
    onDeepLink(handler: (path: string) => void): () => void;
  };
}

declare global {
  interface Window {
    __SOVLIUM_NATIVE__?: boolean;
    __SOVLIUM_NATIVE_OS__?: string;
    __SOVLIUM_ELECTRON__?: boolean;
    __SOVLIUM_ELECTRON_SURFACE__?: 'main' | 'conference';
    sovliumDesktop?: SovliumDesktopAPI;
  }
}

export {};
