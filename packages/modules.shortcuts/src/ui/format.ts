import { detectPlatform } from '../binding';
import type { Chord, ShortcutBinding, ShortcutModifier } from '../types';

const CODE_LABELS: Record<string, string> = {
  Space: 'Space',
  Escape: 'Esc',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Home: 'Home',
  End: 'End',
  PageUp: 'Page Up',
  PageDown: 'Page Down',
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

function keyLabel(code: string): string {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return code.slice(6);
  if (code.startsWith('F') && /^F\d+$/.test(code)) return code;
  return CODE_LABELS[code] ?? code;
}

function modifierLabel(
  modifier: ShortcutModifier,
  mac: boolean,
  text: (key: string) => string,
): string {
  if (mac) {
    if (modifier === 'Primary' || modifier === 'Meta') return '⌘';
    if (modifier === 'Alt') return '⌥';
    if (modifier === 'Shift') return '⇧';
    if (modifier === 'Control') return '⌃';
  }
  if (modifier === 'Primary') return text('keys.primary');
  if (modifier === 'Meta') return text('keys.meta');
  if (modifier === 'Alt') return text('keys.alt');
  if (modifier === 'Shift') return text('keys.shift');
  return text('keys.control');
}

export function bindingParts(
  value: ShortcutBinding,
  text: (key: string) => string,
  mac = detectPlatform() === 'macos',
): string[] {
  return [
    ...value.modifiers.map((modifier) => modifierLabel(modifier, mac, text)),
    ...value.inputs.map((input) => {
      if (input.type === 'keyboard') return keyLabel(input.code);
      if (input.type === 'mouse') return text(`mouse.${input.button}`);
      return text(input.axis === 'horizontal' ? 'wheel.horizontal' : 'wheel.vertical');
    }),
  ];
}

/** Записывает фактически зажатые клавиши. Primary подставляется вместо Ctrl или Command. */
export function chordToBinding(chord: Chord): ShortcutBinding {
  const modifiers: ShortcutModifier[] = [];
  const mac = detectPlatform() === 'macos';
  if (chord.meta && !chord.control) modifiers.push(mac ? 'Primary' : 'Meta');
  else if (chord.control && !chord.meta) modifiers.push(mac ? 'Control' : 'Primary');
  else {
    if (chord.control) modifiers.push('Control');
    if (chord.meta) modifiers.push('Meta');
  }
  if (chord.alt) modifiers.push('Alt');
  if (chord.shift) modifiers.push('Shift');
  return { modifiers, inputs: chord.inputs };
}

export function bindingText(
  value: ShortcutBinding,
  text: (key: string) => string,
  mac = detectPlatform() === 'macos',
): string {
  return bindingParts(value, text, mac).join(' + ');
}
