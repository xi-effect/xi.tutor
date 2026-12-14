import {
  app,
  globalShortcut,
  screen,
  shell,
  systemPreferences,
  type Display,
  type WebContents,
} from 'electron';
import { createRequire as createModuleRequire } from 'node:module';
import { EVENTS } from '../shared/channels';
import type {
  RemoteControlActivation,
  RemoteControlDisplay,
  RemoteControlStatus,
  RemoteControlStopReason,
} from '../shared/types';
import {
  createInjector,
  parseRemoteInput,
  pointInRect,
  type Injector,
  type ScreenPoint,
  type ScreenRect,
} from './remote-control-core';
import { sendToRenderer } from './send';
import { resolveSharedDisplay, setShareAnnotationDrawing } from './share-annotations';

/**
 * AnyDesk-like remote control of the shared screen.
 *
 * The call renderer receives input from the participant it granted control to
 * (LiveKit data channel) and forwards it here; `@jitsi/robotjs` injects it
 * into the OS. Coordinates arrive normalized to the shared display.
 *
 * Injection is a lease held by one renderer: it starts only for the shared
 * display, ends when that renderer stops renewing it, navigates or dies, and
 * can always be cut from the keyboard of this computer.
 */

type Robot = typeof import('@jitsi/robotjs');

const isMac = process.platform === 'darwin';
const isWindows = process.platform === 'win32';

const ACCESSIBILITY_SETTINGS_URL =
  'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility';

/** The renderer renews every second; a hung or crashed one loses control after this. */
const LEASE_MS = 5000;
const WATCH_INTERVAL_MS = 1000;
// Only fresh input or a confirmed hold extends this independent native watchdog.
const HELD_IDLE_MS = 4000;
const SETTLE_ATTEMPTS = 6;

/** Not taken by either OS, and awkward enough not to be pressed by accident. */
const STOP_ACCELERATOR = 'Control+Alt+Escape';
const STOP_SHORTCUT_LABEL = isMac ? '⌃⌥Esc' : 'Ctrl+Alt+Esc';

type Session = {
  owner: WebContents;
  injector: Injector;
  /** Shared display in the units the native module expects. */
  target: ScreenRect;
  leaseUntil: number;
  lastInputAt: number;
  stopShortcut: boolean;
  dispose(): void;
};

let robot: Robot | null | undefined;
let session: Session | null = null;
let quitHookInstalled = false;

function loadRobot(): Robot | null {
  if (robot === undefined) {
    try {
      // Native addon: loaded lazily so a missing prebuild only disables remote control.
      robot = createModuleRequire(import.meta.url)('@jitsi/robotjs') as Robot;
      // Defaults sleep 10 ms after every injected event.
      robot.setMouseDelay(0);
      robot.setKeyboardDelay(0);
    } catch (error) {
      console.warn('[xi.electron] remote control input is unavailable', error);
      robot = null;
    }
  }
  return robot;
}

function isTrusted(prompt = false): boolean {
  return !isMac || systemPreferences.isTrustedAccessibilityClient(prompt);
}

/** robotjs takes physical pixels on Windows and points (= DIP) on macOS. */
function nativeRect(display: Display): ScreenRect {
  const { bounds } = display;
  if (!isWindows) return bounds;
  try {
    return screen.dipToScreenRect(null, bounds);
  } catch {
    const origin = screen.dipToScreenPoint({ x: bounds.x, y: bounds.y });
    return {
      x: origin.x,
      y: origin.y,
      width: Math.round(bounds.width * display.scaleFactor),
      height: Math.round(bounds.height * display.scaleFactor),
    };
  }
}

function resolveTarget(): { state: RemoteControlDisplay; rect: ScreenRect | null } {
  const shared = resolveSharedDisplay();
  if (!shared) return { state: 'none', rect: null };
  if (!shared.exact) return { state: 'unknown', rect: null };
  const rect = nativeRect(shared.display);
  // The native module reads the pointer position into an unsigned type before a
  // click on macOS, so a display left of or above the main one cannot be clicked.
  if (isMac && (rect.x < 0 || rect.y < 0)) return { state: 'unreachable', rect: null };
  return { state: 'ok', rect };
}

export function remoteControlStatus(prompt = false): RemoteControlStatus {
  return {
    supported: (isMac || isWindows) && loadRobot() !== null,
    trusted: isTrusted(prompt),
    display: resolveTarget().state,
  };
}

export async function requestRemoteControlAccess(): Promise<RemoteControlStatus> {
  // Prompting also adds the app to the Accessibility list, so the user only has to flip the switch.
  const status = remoteControlStatus(true);
  if (isMac && !status.trusted) await shell.openExternal(ACCESSIBILITY_SETTINGS_URL);
  return status;
}

/**
 * macOS applies a posted move asynchronously, while the native click reads the
 * pointer position right away: without the wait the click lands on the old spot.
 */
function createSettle(r: Robot): (point: ScreenPoint) => void {
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  return (point) => {
    for (let attempt = 0; attempt < SETTLE_ATTEMPTS; attempt += 1) {
      const position = r.getMousePos();
      if (Math.abs(position.x - point.x) <= 1 && Math.abs(position.y - point.y) <= 1) return;
      try {
        Atomics.wait(sleeper, 0, 0, 1);
      } catch {
        // Blocking is not allowed on this thread: the click goes ahead without the wait.
        return;
      }
    }
  };
}

function stop(reason: RemoteControlStopReason | null): void {
  const current = session;
  if (!current) return;
  session = null;
  current.injector.releaseAll();
  current.dispose();
  // A stop the renderer did not ask for has to reach the call, so the controller is told.
  if (reason) sendToRenderer(current.owner, EVENTS.remoteControlStopped, reason);
}

function retarget(): void {
  if (!session) return;
  // Windows caches the virtual screen for absolute pointer moves.
  if (isWindows) loadRobot()?.updateScreenMetrics();
  const { rect } = resolveTarget();
  if (!rect) {
    stop('display');
    return;
  }
  session.target = rect;
}

function watch(): void {
  const current = session;
  if (!current) return;
  const now = Date.now();
  if (now > current.leaseUntil) {
    stop('expired');
    return;
  }
  if (!isTrusted()) {
    stop('permission');
    return;
  }
  if (current.injector.isHolding() && now - current.lastInputAt > HELD_IDLE_MS) {
    current.injector.releaseAll();
  }
}

function start(owner: WebContents, r: Robot, target: ScreenRect): Session {
  const injector = createInjector({
    robot: r,
    platform: isMac ? 'darwin' : 'win32',
    toScreen: (x, y) => (session ? pointInRect(session.target, x, y) : null),
    settle: isMac ? createSettle(r) : undefined,
  });

  const onOwnerGone = () => {
    if (session?.owner === owner) stop(null);
  };
  const onNavigation = (details: { isMainFrame: boolean; isSameDocument: boolean }) => {
    if (details.isMainFrame && !details.isSameDocument) onOwnerGone();
  };
  owner.once('destroyed', onOwnerGone);
  owner.on('render-process-gone', onOwnerGone);
  owner.on('did-start-navigation', onNavigation);

  screen.on('display-metrics-changed', retarget);
  screen.on('display-added', retarget);
  screen.on('display-removed', retarget);

  let stopShortcut = false;
  try {
    stopShortcut = globalShortcut.register(STOP_ACCELERATOR, () => stop('shortcut'));
  } catch (error) {
    console.warn('[xi.electron] remote control stop shortcut is unavailable', error);
  }

  const timer = setInterval(watch, WATCH_INTERVAL_MS);

  if (!quitHookInstalled) {
    quitHookInstalled = true;
    app.on('before-quit', () => stop(null));
  }

  if (isWindows) r.updateScreenMetrics();
  // Injected clicks would otherwise land on the annotation canvas and draw.
  setShareAnnotationDrawing(false);

  return {
    owner,
    injector,
    target,
    leaseUntil: Date.now() + LEASE_MS,
    lastInputAt: Date.now(),
    stopShortcut,
    dispose() {
      clearInterval(timer);
      if (stopShortcut) globalShortcut.unregister(STOP_ACCELERATOR);
      screen.off('display-metrics-changed', retarget);
      screen.off('display-added', retarget);
      screen.off('display-removed', retarget);
      if (!owner.isDestroyed()) {
        owner.off('destroyed', onOwnerGone);
        owner.off('render-process-gone', onOwnerGone);
        owner.off('did-start-navigation', onNavigation);
      }
    },
  };
}

const INACTIVE: RemoteControlActivation = { active: false, stopShortcut: null };

function activation(current: Session): RemoteControlActivation {
  return { active: true, stopShortcut: current.stopShortcut ? STOP_SHORTCUT_LABEL : null };
}

/** Starts injection for `owner`, or renews the lease it already holds. */
export function setRemoteControlActive(
  owner: WebContents,
  enabled: boolean,
  heldOnRenew?: boolean,
): RemoteControlActivation {
  if (!enabled) {
    if (session?.owner === owner) stop(null);
    return INACTIVE;
  }
  if (session) {
    if (session.owner !== owner) return INACTIVE;
    const now = Date.now();
    if (now > session.leaseUntil) {
      stop('expired');
      return INACTIVE;
    }
    if (heldOnRenew) session.lastInputAt = now;
    session.leaseUntil = now + LEASE_MS;
    return activation(session);
  }
  // A queued renewal cannot start a new lease after the emergency shortcut.
  if (heldOnRenew !== undefined) return INACTIVE;
  const r = loadRobot();
  if (!r || !(isMac || isWindows) || !isTrusted()) return INACTIVE;
  const { rect } = resolveTarget();
  if (!rect) return INACTIVE;
  session = start(owner, r, rect);
  return activation(session);
}

export function injectRemoteInput(owner: WebContents, payload: unknown): void {
  const current = session;
  if (!current || current.owner !== owner) return;
  const input = parseRemoteInput(payload);
  if (!input) return;
  current.lastInputAt = Date.now();
  try {
    current.injector.inject(input);
  } catch (error) {
    console.warn('[xi.electron] remote input failed', input.type, error);
    stop('input-error');
  }
}

export function releaseRemoteInput(owner: WebContents): void {
  if (session?.owner === owner) session.injector.releaseAll();
}
