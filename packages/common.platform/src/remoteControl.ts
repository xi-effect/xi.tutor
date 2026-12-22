/**
 * Remote control of the shared screen, Electron shell only
 * (see apps/xi.electron/src/main/remote-control.ts).
 */

import { isElectronShell } from './detect';
import { getSovliumDesktop } from './electron';
import type {
  RemoteControlActivation,
  RemoteControlStatus,
  RemoteControlStopReason,
  RemoteInput,
} from './electron-api';

export type {
  RemoteControlActivation,
  RemoteControlDisplay,
  RemoteControlStatus,
  RemoteControlStopReason,
  RemoteInput,
  RemoteModifiers,
  RemoteMouseButton,
  RemoteOrigin,
} from './electron-api';

const UNSUPPORTED: RemoteControlStatus = { supported: false, trusted: false, display: 'none' };
const INACTIVE: RemoteControlActivation = { active: false, stopShortcut: null };

export async function getRemoteControlStatus(): Promise<RemoteControlStatus> {
  if (!isElectronShell()) return UNSUPPORTED;
  return (await getSovliumDesktop()?.remoteControl?.status()) ?? UNSUPPORTED;
}

/** macOS: shows the Accessibility prompt and opens its settings pane. */
export async function requestRemoteControlAccess(): Promise<RemoteControlStatus> {
  if (!isElectronShell()) return UNSUPPORTED;
  return (await getSovliumDesktop()?.remoteControl?.requestAccess()) ?? UNSUPPORTED;
}

/**
 * `true` starts input injection or renews its lease; the shell drops control
 * on its own when the lease is not renewed. `false` stops at once.
 */
export async function setRemoteControlActive(
  enabled: boolean,
  heldOnRenew?: boolean,
): Promise<RemoteControlActivation> {
  if (!isElectronShell()) return INACTIVE;
  return (await getSovliumDesktop()?.remoteControl?.setActive(enabled, heldOnRenew)) ?? INACTIVE;
}

/** Input is dropped by the shell unless control is currently active. */
export function sendRemoteInput(input: RemoteInput): void {
  getSovliumDesktop()?.remoteControl?.input(input);
}

/** Lifts the buttons and modifiers the controller holds, without ending control. */
export function releaseRemoteInput(): void {
  getSovliumDesktop()?.remoteControl?.releaseAll?.();
}

/** The shell stopped control on its own: the stop shortcut, a lost display or permission. */
export function onRemoteControlStopped(
  handler: (reason: RemoteControlStopReason) => void,
): () => void {
  return getSovliumDesktop()?.remoteControl?.onStopped?.(handler) ?? (() => undefined);
}
