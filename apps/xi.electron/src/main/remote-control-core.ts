import type {
  RemoteInput,
  RemoteModifiers,
  RemoteMouseButton,
  RemoteOrigin,
} from '../shared/types';
import { asBoolean, asNumber, asRecord, asString } from './ipc/coerce.ts';

/**
 * Remote-control input: validation and translation into native calls.
 *
 * No Electron imports, so the whole path from an untrusted payload to the
 * native module is unit-tested against a recording fake.
 */

export type InputPlatform = 'darwin' | 'win32';
export type ScreenPoint = { x: number; y: number };
export type ScreenRect = { x: number; y: number; width: number; height: number };

/** The part of `@jitsi/robotjs` that remote control uses. */
export interface InputRobot {
  moveMouse(x: number, y: number): void;
  /** The native binding takes the dragged button; the published typings omit it. */
  dragMouse(x: number, y: number, button?: string): void;
  mouseToggle(down: string, button: string): void;
  mouseClick(button: string, double: boolean): void;
  scrollMouse(x: number, y: number): void;
  keyTap(key: string, modifier: string[]): void;
  keyToggle(key: string, down: string): void;
  typeString(text: string): void;
  unicodeTap(value: number): void;
}

export interface InjectorOptions {
  robot: InputRobot;
  platform: InputPlatform;
  /** Display-relative 0..1 to the units the robot expects; `null` when the display is gone. */
  toScreen(x: number, y: number): ScreenPoint | null;
  /** Gives the OS time to apply a pointer move before a button event reads the pointer position. */
  settle?(point: ScreenPoint): void;
}

export interface Injector {
  inject(input: RemoteInput): void;
  /** Lifts every button and modifier this injector pressed. */
  releaseAll(): void;
  isHolding(): boolean;
}

/** Browser wheel deltas are ~100 px per notch; Windows expects 120 per notch. */
const WINDOWS_WHEEL_SCALE = 1.2;
const MAX_WHEEL = 2000;
/** UTF-16 units per message; the sender splits longer IME commits. */
export const MAX_TEXT_LENGTH = 32;

const BUTTONS: readonly RemoteMouseButton[] = ['left', 'right', 'middle'];

const NAMED_KEYS = new Set([
  'backspace',
  'delete',
  'enter',
  'tab',
  'escape',
  'up',
  'down',
  'left',
  'right',
  'home',
  'end',
  'pageup',
  'pagedown',
  'space',
  'insert',
  ...Array.from({ length: 12 }, (_, i) => `f${i + 1}`),
]);
/** Keys the native module has no code for; `keyTap` throws on them. */
const UNSUPPORTED_KEYS: Record<InputPlatform, ReadonlySet<string>> = {
  darwin: new Set(['insert']),
  win32: new Set(),
};
const CHAR_KEYS = /^[a-z0-9\-=[\]\\;',./`]$/;

const NO_MODIFIERS: RemoteModifiers = { shift: false, ctrl: false, alt: false, meta: false };

/** Maps 0..1 across a display onto its pixels (or points); the last pixel is `width - 1`. */
export function pointInRect(rect: ScreenRect, x: number, y: number): ScreenPoint {
  return {
    x: rect.x + Math.round(x * Math.max(0, rect.width - 1)),
    y: rect.y + Math.round(y * Math.max(0, rect.height - 1)),
  };
}

/** Cmd+C from a Mac must copy on Windows and vice versa. */
export function modifierKeys(
  mods: RemoteModifiers,
  origin: RemoteOrigin,
  platform: InputPlatform,
): string[] {
  const isMac = platform === 'darwin';
  const keys = new Set<string>();
  if (mods.shift) keys.add('shift');
  if (mods.alt) keys.add('alt');
  const shortcut = origin === 'mac' ? mods.meta : mods.ctrl;
  const other = origin === 'mac' ? mods.ctrl : mods.meta;
  if (shortcut) keys.add(isMac ? 'command' : 'control');
  if (other) keys.add(isMac || origin === 'mac' ? 'control' : 'command');
  return [...keys];
}

function isControlCharacter(codePoint: number): boolean {
  return codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f);
}

function isSurrogate(codePoint: number): boolean {
  return codePoint >= 0xd800 && codePoint <= 0xdfff;
}

/**
 * Types text as Unicode, independent of the keyboard layout on this computer.
 *
 * `typeString` narrows every code point to 16 bits: on Windows a surrogate
 * pair has to be sent as two units, and on macOS characters outside the BMP
 * (emoji) cannot be typed at all — they are skipped rather than garbled.
 */
function typeText(robot: InputRobot, platform: InputPlatform, text: string): void {
  let plain = '';
  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (isControlCharacter(codePoint) || isSurrogate(codePoint)) continue;
    if (platform === 'darwin') {
      if (codePoint <= 0xffff) plain += char;
      continue;
    }
    for (let i = 0; i < char.length; i += 1) robot.unicodeTap(char.charCodeAt(i));
  }
  if (plain) robot.typeString(plain);
}

export function createInjector({ robot, platform, toScreen, settle }: InjectorOptions): Injector {
  const isMac = platform === 'darwin';
  const wheelScale = platform === 'win32' ? WINDOWS_WHEEL_SCALE : 1;
  /** Pressed buttons with the modifiers held for them. */
  const buttons = new Map<RemoteMouseButton, string[]>();
  /** Modifier keys held down, counted per holder. */
  const modifiers = new Map<string, number>();

  const holdModifiers = (keys: string[]) => {
    for (const key of keys) {
      const holders = modifiers.get(key) ?? 0;
      if (holders === 0) robot.keyToggle(key, 'down');
      modifiers.set(key, holders + 1);
    }
  };

  const dropModifiers = (keys: string[]) => {
    for (const key of keys) {
      const holders = modifiers.get(key) ?? 0;
      if (holders > 1) {
        modifiers.set(key, holders - 1);
        continue;
      }
      if (holders === 1) robot.keyToggle(key, 'up');
      modifiers.delete(key);
    }
  };

  const withModifiers = (keys: string[], action: () => void) => {
    holdModifiers(keys);
    try {
      action();
    } finally {
      dropModifiers(keys);
    }
  };

  const moveTo = (point: ScreenPoint) => {
    const dragged = buttons.has('left') ? 'left' : buttons.keys().next().value;
    // macOS apps only see a drag in "dragged" events, not in plain moves.
    if (isMac && dragged) robot.dragMouse(point.x, point.y, dragged);
    else robot.moveMouse(point.x, point.y);
  };

  const press = (input: Extract<RemoteInput, { type: 'button' }>, point: ScreenPoint) => {
    moveTo(point);
    if (buttons.has(input.button)) return;
    settle?.(point);
    const keys = modifierKeys(input.mods, input.origin, platform);
    if (isMac && input.button === 'left' && input.clicks >= 2 && buttons.size === 0) {
      // macOS takes the click count from the event; only the native double click sets it.
      // It is a complete click, so the release that follows finds nothing held.
      withModifiers(keys, () => robot.mouseClick('left', true));
      return;
    }
    holdModifiers(keys);
    try {
      robot.mouseToggle('down', input.button);
    } catch (error) {
      dropModifiers(keys);
      throw error;
    }
    buttons.set(input.button, keys);
  };

  const release = (button: RemoteMouseButton, point: ScreenPoint) => {
    const keys = buttons.get(button);
    // The press was never applied: a stale event, a double click, or a release-all in between.
    if (!keys) return;
    moveTo(point);
    settle?.(point);
    try {
      robot.mouseToggle('up', button);
      buttons.delete(button);
    } finally {
      dropModifiers(keys);
    }
  };

  return {
    inject(input) {
      switch (input.type) {
        case 'move': {
          const point = toScreen(input.x, input.y);
          if (point) moveTo(point);
          return;
        }
        case 'button': {
          const point = toScreen(input.x, input.y);
          if (!point) return;
          if (input.down) press(input, point);
          else release(input.button, point);
          return;
        }
        case 'wheel': {
          const dx = Math.round(-input.dx * wheelScale);
          const dy = Math.round(-input.dy * wheelScale);
          if (dx === 0 && dy === 0) return;
          withModifiers(modifierKeys(input.mods, input.origin, platform), () =>
            robot.scrollMouse(dx, dy),
          );
          return;
        }
        case 'text':
          typeText(robot, platform, input.text);
          return;
        case 'key':
          if (UNSUPPORTED_KEYS[platform].has(input.key)) return;
          robot.keyTap(input.key, modifierKeys(input.mods, input.origin, platform));
          return;
      }
    },

    releaseAll() {
      for (const button of buttons.keys()) {
        try {
          robot.mouseToggle('up', button);
        } catch {
          // nothing to release
        }
      }
      buttons.clear();
      for (const key of modifiers.keys()) {
        try {
          robot.keyToggle(key, 'up');
        } catch {
          // nothing to release
        }
      }
      modifiers.clear();
    },

    isHolding() {
      return buttons.size > 0 || modifiers.size > 0;
    },
  };
}

function unit(value: unknown): number | null {
  const n = asNumber(value, Number.NaN);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
}

function parseMods(value: unknown): RemoteModifiers {
  const record = asRecord(value);
  return {
    shift: asBoolean(record.shift),
    ctrl: asBoolean(record.ctrl),
    alt: asBoolean(record.alt),
    meta: asBoolean(record.meta),
  };
}

function parseOrigin(value: unknown): RemoteOrigin {
  return value === 'mac' ? 'mac' : 'other';
}

function clampWheel(value: unknown): number {
  return Math.min(MAX_WHEEL, Math.max(-MAX_WHEEL, asNumber(value)));
}

/** Only pointer, wheel, key and text events pass; anything else is `null`. */
export function parseRemoteInput(value: unknown): RemoteInput | null {
  const record = asRecord(value);
  switch (record.type) {
    case 'move': {
      const x = unit(record.x);
      const y = unit(record.y);
      return x === null || y === null ? null : { type: 'move', x, y };
    }
    case 'button': {
      const x = unit(record.x);
      const y = unit(record.y);
      const button = BUTTONS.find((item) => item === record.button);
      if (x === null || y === null || !button || typeof record.down !== 'boolean') return null;
      return {
        type: 'button',
        x,
        y,
        button,
        down: record.down,
        clicks: Math.max(1, Math.min(3, Math.round(asNumber(record.clicks, 1)))),
        mods: parseMods(record.mods),
        origin: parseOrigin(record.origin),
      };
    }
    case 'wheel': {
      const dx = clampWheel(record.dx);
      const dy = clampWheel(record.dy);
      if (dx === 0 && dy === 0) return null;
      return {
        type: 'wheel',
        dx,
        dy,
        mods: record.mods === undefined ? NO_MODIFIERS : parseMods(record.mods),
        origin: parseOrigin(record.origin),
      };
    }
    case 'text': {
      const text = asString(record.text);
      return text && text.length <= MAX_TEXT_LENGTH ? { type: 'text', text } : null;
    }
    case 'key': {
      const key = asString(record.key);
      if (!NAMED_KEYS.has(key) && !CHAR_KEYS.test(key)) return null;
      return { type: 'key', key, mods: parseMods(record.mods), origin: parseOrigin(record.origin) };
    }
    default:
      return null;
  }
}
