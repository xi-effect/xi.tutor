import { describe, expect, it } from 'vitest';
import {
  isComposingKey,
  keyboardEventToInput,
  modifiersOf,
  textToInputs,
  type KeyEventLike,
} from '../keymap';

const NONE = { shift: false, ctrl: false, alt: false, meta: false };

function key(patch: Partial<KeyEventLike> & { altGraph?: boolean }): KeyEventLike {
  const { altGraph = false, ...event } = patch;
  return {
    key: '',
    code: '',
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isComposing: false,
    getModifierState: (name) => name === 'AltGraph' && altGraph,
    ...event,
  };
}

describe('keyboardEventToInput: text', () => {
  it('sends Latin and Cyrillic characters as the text the user sees', () => {
    expect(keyboardEventToInput(key({ key: 'a', code: 'KeyA' }), 'other')).toEqual({
      type: 'text',
      text: 'a',
    });
    // The same physical key on a Russian layout.
    expect(keyboardEventToInput(key({ key: 'ф', code: 'KeyA' }), 'other')).toEqual({
      type: 'text',
      text: 'ф',
    });
    expect(
      keyboardEventToInput(key({ key: 'Ё', code: 'Backquote', shiftKey: true }), 'mac'),
    ).toEqual({
      type: 'text',
      text: 'Ё',
    });
  });

  it('sends shifted characters and punctuation as text', () => {
    expect(keyboardEventToInput(key({ key: 'A', code: 'KeyA', shiftKey: true }), 'other')).toEqual({
      type: 'text',
      text: 'A',
    });
    expect(keyboardEventToInput(key({ key: '?', code: 'Slash', shiftKey: true }), 'other')).toEqual(
      {
        type: 'text',
        text: '?',
      },
    );
    // «,» on a Russian layout is Shift+Slash's neighbour, not the Comma key.
    expect(keyboardEventToInput(key({ key: 'б', code: 'Comma' }), 'other')).toEqual({
      type: 'text',
      text: 'б',
    });
  });

  it('sends a character outside the BMP whole', () => {
    expect(keyboardEventToInput(key({ key: '😀', code: '' }), 'other')).toEqual({
      type: 'text',
      text: '😀',
    });
  });

  it('treats macOS Option and AltGr as ways to type a character', () => {
    expect(keyboardEventToInput(key({ key: '«', code: 'Backslash', altKey: true }), 'mac')).toEqual(
      {
        type: 'text',
        text: '«',
      },
    );
    expect(
      keyboardEventToInput(
        key({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true }),
        'other',
      ),
    ).toEqual({ type: 'text', text: '@' });
  });
});

describe('keyboardEventToInput: keys and shortcuts', () => {
  it('sends shortcuts by the physical key, whatever the layout', () => {
    // Ctrl+C typed on a Russian layout reports «с».
    expect(keyboardEventToInput(key({ key: 'с', code: 'KeyC', ctrlKey: true }), 'other')).toEqual({
      type: 'key',
      key: 'c',
      mods: { ...NONE, ctrl: true },
      origin: 'other',
    });
    expect(
      keyboardEventToInput(key({ key: 'z', code: 'KeyZ', metaKey: true, shiftKey: true }), 'mac'),
    ).toEqual({
      type: 'key',
      key: 'z',
      mods: { ...NONE, meta: true, shift: true },
      origin: 'mac',
    });
  });

  it('treats Alt outside macOS as a shortcut modifier', () => {
    expect(keyboardEventToInput(key({ key: 'f', code: 'KeyF', altKey: true }), 'other')).toEqual({
      type: 'key',
      key: 'f',
      mods: { ...NONE, alt: true },
      origin: 'other',
    });
  });

  it('maps editing and navigation keys', () => {
    const cases: Array<[string, string]> = [
      ['Enter', 'enter'],
      ['NumpadEnter', 'enter'],
      ['Backspace', 'backspace'],
      ['Delete', 'delete'],
      ['Tab', 'tab'],
      ['Escape', 'escape'],
      ['ArrowUp', 'up'],
      ['ArrowDown', 'down'],
      ['ArrowLeft', 'left'],
      ['ArrowRight', 'right'],
      ['Home', 'home'],
      ['End', 'end'],
      ['PageUp', 'pageup'],
      ['PageDown', 'pagedown'],
      ['F5', 'f5'],
      ['F12', 'f12'],
    ];
    for (const [code, name] of cases) {
      const input = keyboardEventToInput(key({ key: code, code }), 'other');
      expect(input, code).toEqual({ type: 'key', key: name, mods: NONE, origin: 'other' });
    }
  });

  it('sends the space bar as a key so that it also works in shortcuts', () => {
    expect(keyboardEventToInput(key({ key: ' ', code: 'Space' }), 'other')).toMatchObject({
      type: 'key',
      key: 'space',
    });
  });

  it('keeps the modifiers of a navigation key', () => {
    expect(
      keyboardEventToInput(key({ key: 'Tab', code: 'Tab', shiftKey: true }), 'other'),
    ).toMatchObject({ key: 'tab', mods: { ...NONE, shift: true } });
    expect(
      keyboardEventToInput(
        key({ key: 'ArrowLeft', code: 'ArrowLeft', shiftKey: true, altKey: true }),
        'mac',
      ),
    ).toMatchObject({ key: 'left', mods: { ...NONE, shift: true, alt: true } });
  });

  it('reads the arrows of a numeric keypad without NumLock', () => {
    expect(keyboardEventToInput(key({ key: 'ArrowUp', code: 'Numpad8' }), 'other')).toMatchObject({
      type: 'key',
      key: 'up',
    });
    // With NumLock it is a digit.
    expect(keyboardEventToInput(key({ key: '8', code: 'Numpad8' }), 'other')).toEqual({
      type: 'text',
      text: '8',
    });
  });

  it('sends nothing for a modifier on its own or an unknown key', () => {
    expect(
      keyboardEventToInput(key({ key: 'Shift', code: 'ShiftLeft', shiftKey: true }), 'other'),
    ).toBeNull();
    expect(
      keyboardEventToInput(key({ key: 'Meta', code: 'MetaLeft', metaKey: true }), 'mac'),
    ).toBeNull();
    expect(keyboardEventToInput(key({ key: 'CapsLock', code: 'CapsLock' }), 'other')).toBeNull();
    expect(
      keyboardEventToInput(key({ key: 'AudioVolumeUp', code: 'AudioVolumeUp' }), 'other'),
    ).toBeNull();
    // Never a property of Object.prototype.
    expect(
      keyboardEventToInput(key({ key: 'constructor', code: 'constructor' }), 'other'),
    ).toBeNull();
  });
});

describe('composed input', () => {
  it('leaves dead keys and IME keystrokes to the text field', () => {
    const dead = key({ key: 'Dead', code: 'Quote' });
    const ime = key({ key: 'Process', code: 'KeyA' });
    const composing = key({ key: 'a', code: 'KeyA', isComposing: true });
    for (const event of [dead, ime, composing]) {
      expect(isComposingKey(event)).toBe(true);
      expect(keyboardEventToInput(event, 'other')).toBeNull();
    }
    expect(isComposingKey(key({ key: 'a', code: 'KeyA' }))).toBe(false);
  });

  it('splits committed text into messages the shell accepts', () => {
    expect(textToInputs('')).toEqual([]);
    expect(textToInputs('привет')).toEqual([{ type: 'text', text: 'привет' }]);

    const long = 'я'.repeat(70);
    const chunks = textToInputs(long);
    expect(chunks.map((chunk) => chunk.text.length)).toEqual([32, 32, 6]);
    expect(chunks.map((chunk) => chunk.text).join('')).toBe(long);
  });

  it('never cuts a surrogate pair in two', () => {
    const text = `${'a'.repeat(31)}😀${'b'.repeat(3)}`;
    const chunks = textToInputs(text);
    expect(chunks.map((chunk) => chunk.text)).toEqual(['a'.repeat(31), '😀bbb']);
    expect(chunks.every((chunk) => chunk.text.length <= 32)).toBe(true);
  });
});

describe('modifiersOf', () => {
  it('copies the four modifiers', () => {
    expect(modifiersOf({ shiftKey: true, ctrlKey: false, altKey: true, metaKey: false })).toEqual({
      shift: true,
      ctrl: false,
      alt: true,
      meta: false,
    });
  });
});
