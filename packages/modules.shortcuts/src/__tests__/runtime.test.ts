import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { binding, setPlatformForTests } from '../binding';
import {
  currentChord,
  installShortcutInput,
  registerShortcutContext,
  registerShortcutHandler,
  replaceShortcutSettings,
  resetShortcutRuntime,
  setShortcutCapture,
} from '../runtime';
import { defaultShortcutSettings } from '../settings';

vi.mock('../analytics', () => ({ trackShortcutTriggered: vi.fn() }));

// Exercise the installed event listeners without a browser or media devices.
class TestKeyboardEvent extends Event {
  code: string;
  key: string;
  ctrlKey = false;
  metaKey = false;
  shiftKey = false;
  altKey = false;
  repeat = false;
  isComposing = false;
  constructor(type: string, code: string, options: Partial<TestKeyboardEvent> = {}) {
    super(type, { cancelable: true });
    this.code = code;
    this.key = code;
    Object.assign(this, options);
  }
  getModifierState() {
    return false;
  }
}

let target: EventTarget;
let uninstall: () => void;
function key(type: 'keydown' | 'keyup', code: string, options: Partial<TestKeyboardEvent> = {}) {
  const event = new TestKeyboardEvent(type, code, options);
  target.dispatchEvent(event);
  return event;
}
function handler(actionId: string, kind: 'board' | 'call' = 'board') {
  const handle = vi.fn();
  registerShortcutContext({ id: kind, kind, instanceId: kind, blocking: false });
  registerShortcutHandler({ actionId, instanceId: kind, handle });
  return handle;
}

beforeEach(() => {
  target = new EventTarget();
  vi.stubGlobal('window', target);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { querySelector: () => null }));
  vi.stubGlobal('Element', class {});
  vi.stubGlobal('KeyboardEvent', TestKeyboardEvent);
  resetShortcutRuntime();
  setPlatformForTests('macos');
  uninstall = installShortcutInput();
});
afterEach(() => {
  uninstall();
  resetShortcutRuntime();
  setPlatformForTests(null);
  vi.unstubAllGlobals();
});

describe('macOS Command key lifecycle', () => {
  it.each(['MetaLeft', 'MetaRight'])(
    'recovers after missing letter keyup and releasing %s',
    (meta) => {
      const undo = handler('board.history.undo');
      const pen = handler('board.tool.pen');
      key('keydown', meta, { metaKey: true });
      key('keydown', 'KeyZ', { metaKey: true });
      key('keyup', meta); // macOS may omit KeyZ keyup while Command is held.
      key('keydown', 'KeyP');
      expect(undo).toHaveBeenCalledTimes(1);
      expect(pen).toHaveBeenCalledTimes(1);
    },
  );

  it('accepts another Command shortcut before Command is released', () => {
    const undo = handler('board.history.undo');
    const all = handler('board.selection.selectAll');
    key('keydown', 'KeyZ', { metaKey: true });
    key('keydown', 'KeyA', { metaKey: true });
    expect(undo).toHaveBeenCalledTimes(1);
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('recovers if Command keyup is missing too', () => {
    const pen = handler('board.tool.pen');
    key('keydown', 'KeyC', { metaKey: true });
    key('keydown', 'KeyP');
    expect(pen).toHaveBeenCalledTimes(1);
  });

  it('keeps auto-repeat from toggling a press action again', () => {
    const undo = handler('board.history.undo');
    key('keydown', 'KeyZ', { metaKey: true });
    key('keydown', 'KeyZ', { metaKey: true, repeat: true });
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('ends a Command hold on release despite missing letter keyup', () => {
    const talk = handler('call.microphone.pushToTalk', 'call');
    replaceShortcutSettings({
      ...defaultShortcutSettings(),
      overrides: [
        {
          actionId: 'call.microphone.pushToTalk',
          platform: 'all',
          bindings: [binding(['KeyB'], ['Primary'])],
          changedAt: 1,
          systemGlobal: false,
        },
      ],
    });
    key('keydown', 'KeyB', { metaKey: true });
    key('keyup', 'MetaLeft');
    expect(talk.mock.calls.map(([invocation]) => invocation.phase)).toEqual(['start', 'end']);
    expect(currentChord().inputs).toEqual([]);
  });

  it('clears recorded keys after releasing Command', () => {
    const capture = vi.fn();
    setShortcutCapture(capture);
    key('keydown', 'KeyZ', { metaKey: true });
    key('keyup', 'MetaLeft');
    expect(capture.mock.lastCall?.[1].inputs).toEqual([]);
  });

  it('resets pressed keys when the window loses focus', () => {
    const pen = handler('board.tool.pen');
    key('keydown', 'KeyC', { metaKey: true });
    target.dispatchEvent(new Event('blur'));
    key('keydown', 'KeyP');
    expect(pen).toHaveBeenCalledTimes(1);
  });

  it('preserves ordinary multi-key combinations', () => {
    key('keydown', 'KeyJ');
    key('keydown', 'KeyK');
    expect(currentChord().inputs).toHaveLength(2);
  });

  it('does not reset Windows key combinations', () => {
    setPlatformForTests('windows');
    key('keydown', 'KeyJ', { ctrlKey: true });
    key('keydown', 'KeyK', { ctrlKey: true });
    expect(currentChord().inputs).toHaveLength(2);
  });
});

describe('single board keys after Command', () => {
  it.each([
    ['KeyC', 'Delete'],
    ['KeyC', 'Backspace'],
    ['KeyZ', 'Delete'],
    ['KeyZ', 'Backspace'],
  ])('dispatches %s then %s', (command, code) => {
    const remove = handler('board.selection.delete');
    key('keydown', command, { metaKey: true });
    key('keyup', 'MetaLeft');
    key('keydown', code);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
