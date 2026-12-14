import type { RemoteInput, RemoteModifiers, RemoteOrigin } from 'common.platform';

/** robotjs key names by `KeyboardEvent.code`; letters are layout-independent this way. */
const CODE_KEYS: Record<string, string> = {
  Backspace: 'backspace',
  Delete: 'delete',
  Enter: 'enter',
  NumpadEnter: 'enter',
  Tab: 'tab',
  Escape: 'escape',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Home: 'home',
  End: 'end',
  PageUp: 'pageup',
  PageDown: 'pagedown',
  Space: 'space',
  Insert: 'insert',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`',
};

function namedKey(name: string): string | null {
  return Object.prototype.hasOwnProperty.call(CODE_KEYS, name) ? CODE_KEYS[name] : null;
}

function keyNameForCode(code: string): string | null {
  const named = namedKey(code);
  if (named) return named;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code.toLowerCase();
  return null;
}

/** The part of `KeyboardEvent` and `MouseEvent` that carries modifiers. */
export type ModifierState = {
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
};

/** The part of `KeyboardEvent` the mapping reads. */
export type KeyEventLike = ModifierState & {
  key: string;
  code: string;
  isComposing: boolean;
  getModifierState(key: string): boolean;
};

export function remoteOrigin(): RemoteOrigin {
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform;
  return /mac|iphone|ipad/i.test(platform) ? 'mac' : 'other';
}

export function modifiersOf(event: ModifierState): RemoteModifiers {
  return {
    shift: event.shiftKey,
    ctrl: event.ctrlKey,
    alt: event.altKey,
    meta: event.metaKey,
  };
}

/** A single user-perceived character (surrogate pairs included), not a named key. */
function isCharacter(key: string): boolean {
  return [...key].length === 1 && key !== ' ';
}

/**
 * An IME, a dead key or a key the browser is still turning into text: the
 * result arrives later as committed text and must not be sent as a key.
 */
export function isComposingKey(event: KeyEventLike): boolean {
  return event.isComposing || event.key === 'Dead' || event.key === 'Process';
}

/**
 * Typed characters travel as text so any layout (Cyrillic included) arrives
 * as the user sees it; shortcuts and navigation keys travel as key taps.
 */
export function keyboardEventToInput(
  event: KeyEventLike,
  origin: RemoteOrigin,
): Extract<RemoteInput, { type: 'key' | 'text' }> | null {
  if (isComposingKey(event)) return null;

  const altGraph = event.getModifierState('AltGraph');
  // macOS Option produces characters (ø, «, …); elsewhere Alt is a shortcut modifier.
  const shortcut = event.ctrlKey || event.metaKey || (event.altKey && origin !== 'mac');
  if (isCharacter(event.key) && (!shortcut || altGraph)) {
    return { type: 'text', text: event.key };
  }

  // The numeric keypad without NumLock reports arrows and Home/End only in `key`.
  const key = keyNameForCode(event.code) ?? namedKey(event.key);
  if (!key) return null;
  return { type: 'key', key, mods: modifiersOf(event), origin };
}

/** Copy, cut and paste travel as shortcuts. Shift and Alt make them something else. */
export function clipboardAction(input: RemoteInput): 'copy' | 'cut' | 'paste' | null {
  if (input.type !== 'key') return null;
  const key = input.key.toLowerCase();
  if (key !== 'c' && key !== 'x' && key !== 'v') return null;
  const { mods, origin } = input;
  if (mods.alt || mods.shift) return null;
  const command = origin === 'mac' ? mods.meta && !mods.ctrl : mods.ctrl && !mods.meta;
  if (!command) return null;
  if (key === 'c') return 'copy';
  if (key === 'x') return 'cut';
  return 'paste';
}

/** Longest text one message carries, in UTF-16 units (the shell accepts 32). */
const TEXT_CHUNK_UNITS = 32;

/** Splits committed text (an IME phrase) into messages without cutting a surrogate pair. */
export function textToInputs(text: string): Array<Extract<RemoteInput, { type: 'text' }>> {
  const inputs: Array<Extract<RemoteInput, { type: 'text' }>> = [];
  let chunk = '';
  for (const char of text) {
    if (chunk.length + char.length > TEXT_CHUNK_UNITS) {
      inputs.push({ type: 'text', text: chunk });
      chunk = '';
    }
    chunk += char;
  }
  if (chunk) inputs.push({ type: 'text', text: chunk });
  return inputs;
}
