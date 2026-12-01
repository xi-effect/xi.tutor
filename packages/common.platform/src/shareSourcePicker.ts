/**
 * In-app screen-share source picker for the Electron shell (Zoom-like).
 *
 * `getDisplayMedia` asks the registered UI to choose a display or window, tells
 * the shell which source to grant, and only then starts the capture.
 */

import { isElectronShell } from './detect';
import { getSovliumDesktop } from './electron';
import type { ShareSource } from './electron-api';

export type { ShareSource };

export type ShareSourcePicker = (sources: ShareSource[]) => Promise<ShareSource | null>;

/** `true` when screen recording was granted while the dialog was open. */
export type ScreenCapturePrompt = () => Promise<boolean>;

export type ShareChoice = 'ready' | 'cancelled' | 'unavailable';

let picker: ShareSourcePicker | null = null;
let screenPrompt: ScreenCapturePrompt | null = null;
let lastSource: ShareSource | null = null;

export const SHARE_SOURCE_CHANGE_EVENT = 'sovlium:share-source-change';

export function registerShareSourcePicker(next: ShareSourcePicker): () => void {
  picker = next;
  return () => {
    if (picker === next) picker = null;
  };
}

export function registerScreenCapturePrompt(next: ScreenCapturePrompt): () => void {
  screenPrompt = next;
  return () => {
    if (screenPrompt === next) screenPrompt = null;
  };
}

/** Screen-recording dialog. `false` when it is not mounted or the user closed it. */
export function requestScreenCapturePrompt(): Promise<boolean> {
  if (!screenPrompt) return Promise.resolve(false);
  return screenPrompt();
}

/** Source granted for the current (or last) screen share; `null` when unknown. */
export function getLastShareSource(): ShareSource | null {
  return lastSource;
}

/**
 * `cancelled` — the user closed the picker. `unavailable` — macOS returned no
 * displays, which is the screen-recording denial. `ready` — capture may start.
 */
export async function chooseShareSource(): Promise<ShareChoice> {
  const desktop = getSovliumDesktop();
  if (!isElectronShell() || !desktop) return 'ready';

  lastSource = null;
  if (!picker) {
    await desktop.screenShare.selectSource(null);
    return 'ready';
  }

  let sources: ShareSource[];
  try {
    sources = await desktop.screenShare.listSources();
  } catch (err) {
    console.warn('[common.platform] screen sources were not listed', err);
    return 'unavailable';
  }
  if (!sources.some((source) => source.kind === 'screen')) return 'unavailable';

  const chosen = await picker(sources);
  if (!chosen) return 'cancelled';

  await desktop.screenShare.selectSource(chosen.id);
  lastSource = chosen;
  window.dispatchEvent(new Event(SHARE_SOURCE_CHANGE_EVENT));
  return 'ready';
}
