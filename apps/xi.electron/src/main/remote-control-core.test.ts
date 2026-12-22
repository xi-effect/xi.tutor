import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RemoteInput, RemoteModifiers } from '../shared/types';
import {
  createInjector,
  modifierKeys,
  parseRemoteInput,
  pointInRect,
  type InputPlatform,
  type InputRobot,
  type ScreenRect,
} from './remote-control-core.ts';

const NONE: RemoteModifiers = { shift: false, ctrl: false, alt: false, meta: false };

/** Records native calls instead of touching the mouse and keyboard of this computer. */
function fakeRobot(): { robot: InputRobot; calls: string[] } {
  const calls: string[] = [];
  const log =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push(`${name}(${args.map((arg) => JSON.stringify(arg)).join(',')})`);
    };
  return {
    calls,
    robot: {
      moveMouse: log('move'),
      dragMouse: log('drag'),
      mouseToggle: log('toggle'),
      mouseClick: log('click'),
      scrollMouse: log('scroll'),
      keyTap: log('tap'),
      keyToggle: log('key'),
      typeString: log('type'),
      unicodeTap: log('unicode'),
    },
  };
}

function setup(
  platform: InputPlatform,
  rect: ScreenRect = { x: 0, y: 0, width: 101, height: 101 },
) {
  const { robot, calls } = fakeRobot();
  const injector = createInjector({
    robot,
    platform,
    toScreen: (x, y) => pointInRect(rect, x, y),
  });
  return { injector, calls };
}

function button(
  down: boolean,
  x: number,
  y: number,
  extra: Partial<Extract<RemoteInput, { type: 'button' }>> = {},
): RemoteInput {
  return {
    type: 'button',
    x,
    y,
    button: 'left',
    down,
    clicks: 1,
    mods: NONE,
    origin: 'other',
    ...extra,
  };
}

describe('pointInRect', () => {
  it('maps the corners of the picture onto the first and the last pixel', () => {
    const rect = { x: 0, y: 0, width: 1920, height: 1080 };
    assert.deepEqual(pointInRect(rect, 0, 0), { x: 0, y: 0 });
    assert.deepEqual(pointInRect(rect, 1, 1), { x: 1919, y: 1079 });
    assert.deepEqual(pointInRect(rect, 0.5, 0.5), { x: 960, y: 540 });
  });

  it('stays inside a display with a negative origin', () => {
    const rect = { x: -2560, y: -300, width: 2560, height: 1440 };
    assert.deepEqual(pointInRect(rect, 0, 0), { x: -2560, y: -300 });
    assert.deepEqual(pointInRect(rect, 1, 1), { x: -1, y: 1139 });
  });

  it('uses the physical size of a scaled display', () => {
    // 1920x1080 at 150% is 2880x1620 physical pixels on Windows.
    const rect = { x: 1920, y: 0, width: 2880, height: 1620 };
    assert.deepEqual(pointInRect(rect, 0.25, 0.75), { x: 2640, y: 1214 });
  });
});

describe('parseRemoteInput', () => {
  it('clamps coordinates to the shared display', () => {
    assert.deepEqual(parseRemoteInput({ type: 'move', x: -3, y: 7 }), { type: 'move', x: 0, y: 1 });
  });

  it('rejects anything that is not pointer, wheel, key or text input', () => {
    for (const payload of [
      null,
      'move',
      { type: 'exec', command: 'rm -rf /' },
      { type: 'move', x: 'a', y: 0 },
      { type: 'move', x: Number.NaN, y: 0 },
      { type: 'button', x: 0, y: 0, button: 'back', down: true },
      { type: 'button', x: 0, y: 0, button: 'left' },
      { type: 'key', key: 'command' },
      { type: 'key', key: 'audio_mute' },
      { type: 'key', key: 'ab' },
      { type: 'text', text: '' },
      { type: 'text', text: 'x'.repeat(33) },
      { type: 'wheel', dx: 0, dy: 0 },
    ]) {
      assert.equal(parseRemoteInput(payload), null, JSON.stringify(payload));
    }
  });

  it('bounds the click count and the wheel delta', () => {
    const click = parseRemoteInput({
      type: 'button',
      x: 0,
      y: 0,
      button: 'left',
      down: true,
      clicks: 99,
    });
    assert.equal(click?.type === 'button' && click.clicks, 3);
    const wheel = parseRemoteInput({ type: 'wheel', dx: 1e9, dy: -1e9 });
    assert.deepEqual(wheel, { type: 'wheel', dx: 2000, dy: -2000, mods: NONE, origin: 'other' });
  });

  it('drops unknown modifier fields', () => {
    const key = parseRemoteInput({ type: 'key', key: 'c', mods: { ctrl: true, hyper: true } });
    assert.deepEqual(key, {
      type: 'key',
      key: 'c',
      mods: { ...NONE, ctrl: true },
      origin: 'other',
    });
  });
});

describe('modifierKeys', () => {
  it('turns the shortcut key of the controller into the one of this computer', () => {
    assert.deepEqual(modifierKeys({ ...NONE, meta: true }, 'mac', 'win32'), ['control']);
    assert.deepEqual(modifierKeys({ ...NONE, ctrl: true }, 'other', 'darwin'), ['command']);
    assert.deepEqual(modifierKeys({ ...NONE, ctrl: true }, 'other', 'win32'), ['control']);
    assert.deepEqual(modifierKeys({ ...NONE, meta: true }, 'mac', 'darwin'), ['command']);
  });

  it('keeps the Windows key apart from Ctrl', () => {
    assert.deepEqual(modifierKeys({ ...NONE, meta: true }, 'other', 'win32'), ['command']);
  });
});

describe('injector', () => {
  it('clicks where the button event points, not where the last move was', () => {
    const { injector, calls } = setup('win32');
    injector.inject({ type: 'move', x: 0.1, y: 0.1 });
    injector.inject(button(true, 0.5, 0.2));
    injector.inject(button(false, 0.5, 0.2));
    assert.deepEqual(calls, [
      'move(10,10)',
      'move(50,20)',
      'toggle("down","left")',
      'move(50,20)',
      'toggle("up","left")',
    ]);
  });

  it('drags on macOS with the held button and drops at the release point', () => {
    const { injector, calls } = setup('darwin');
    injector.inject(button(true, 0.1, 0.1, { button: 'right' }));
    injector.inject({ type: 'move', x: 0.2, y: 0.2 });
    injector.inject(button(false, 0.3, 0.3, { button: 'right' }));
    injector.inject({ type: 'move', x: 0.4, y: 0.4 });
    assert.deepEqual(calls, [
      'move(10,10)',
      'toggle("down","right")',
      'drag(20,20,"right")',
      'drag(30,30,"right")',
      'toggle("up","right")',
      'move(40,40)',
    ]);
    assert.equal(injector.isHolding(), false);
  });

  it('sends one native double click on macOS and ignores the release after it', () => {
    const { injector, calls } = setup('darwin');
    injector.inject(button(true, 0.5, 0.5));
    injector.inject(button(false, 0.5, 0.5));
    injector.inject(button(true, 0.5, 0.5, { clicks: 2 }));
    injector.inject(button(false, 0.5, 0.5, { clicks: 2 }));
    assert.deepEqual(calls, [
      'move(50,50)',
      'toggle("down","left")',
      'drag(50,50,"left")',
      'toggle("up","left")',
      'move(50,50)',
      'click("left",true)',
    ]);
    assert.equal(injector.isHolding(), false);
  });

  it('lets Windows count the double click itself', () => {
    const { injector, calls } = setup('win32');
    injector.inject(button(true, 0.5, 0.5, { clicks: 2 }));
    injector.inject(button(false, 0.5, 0.5, { clicks: 2 }));
    assert.deepEqual(calls, [
      'move(50,50)',
      'toggle("down","left")',
      'move(50,50)',
      'toggle("up","left")',
    ]);
  });

  it('ignores a release without a press and a repeated press', () => {
    const { injector, calls } = setup('win32');
    injector.inject(button(false, 0.5, 0.5));
    assert.deepEqual(calls, []);
    injector.inject(button(true, 0.5, 0.5));
    injector.inject(button(true, 0.6, 0.6));
    assert.deepEqual(calls, ['move(50,50)', 'toggle("down","left")', 'move(60,60)']);
  });

  it('holds modifiers for the whole press and lifts them with the button', () => {
    const { injector, calls } = setup('win32');
    injector.inject(button(true, 0, 0, { mods: { ...NONE, shift: true, ctrl: true } }));
    assert.equal(injector.isHolding(), true);
    injector.inject(button(false, 1, 1));
    assert.deepEqual(calls, [
      'move(0,0)',
      'key("shift","down")',
      'key("control","down")',
      'toggle("down","left")',
      'move(100,100)',
      'toggle("up","left")',
      'key("shift","up")',
      'key("control","up")',
    ]);
    assert.equal(injector.isHolding(), false);
  });

  it('releases every held button and modifier at once', () => {
    const { injector, calls } = setup('win32');
    injector.inject(button(true, 0, 0, { mods: { ...NONE, alt: true } }));
    injector.inject(button(true, 0, 0, { button: 'right' }));
    calls.length = 0;
    injector.releaseAll();
    assert.deepEqual(calls, ['toggle("up","left")', 'toggle("up","right")', 'key("alt","up")']);
    assert.equal(injector.isHolding(), false);
    // The late release of the controller must not press or lift anything again.
    injector.inject(button(false, 0, 0));
    assert.equal(calls.length, 3);
  });

  it('retries a failed button release during shutdown', () => {
    const { robot, calls } = fakeRobot();
    const injector = createInjector({ robot, platform: 'win32', toScreen: (x, y) => ({ x, y }) });
    injector.inject(button(true, 0, 0));
    const toggle = robot.mouseToggle;
    robot.mouseToggle = () => {
      throw new Error('native release failed');
    };
    assert.throws(() => injector.inject(button(false, 0, 0)));
    assert.equal(injector.isHolding(), true);
    robot.mouseToggle = toggle;
    injector.releaseAll();
    assert.equal(calls.at(-1), 'toggle("up","left")');
    assert.equal(injector.isHolding(), false);
  });

  it('does not leave a modifier down when the native press fails', () => {
    const { robot, calls } = fakeRobot();
    robot.mouseToggle = () => {
      throw new Error('native failure');
    };
    const injector = createInjector({
      robot,
      platform: 'win32',
      toScreen: (x, y) => ({ x, y }),
    });
    assert.throws(() => injector.inject(button(true, 0, 0, { mods: { ...NONE, shift: true } })));
    assert.deepEqual(calls, ['move(0,0)', 'key("shift","down")', 'key("shift","up")']);
    assert.equal(injector.isHolding(), false);
  });

  it('does nothing when the shared display is gone', () => {
    const { robot, calls } = fakeRobot();
    const injector = createInjector({ robot, platform: 'win32', toScreen: () => null });
    injector.inject({ type: 'move', x: 0.5, y: 0.5 });
    injector.inject(button(true, 0.5, 0.5));
    assert.deepEqual(calls, []);
  });

  it('waits for the pointer before a click on macOS', () => {
    const { robot, calls } = fakeRobot();
    const injector = createInjector({
      robot,
      platform: 'darwin',
      toScreen: (x, y) => ({ x, y }),
      settle: (point) => calls.push(`settle(${point.x},${point.y})`),
    });
    injector.inject({ type: 'move', x: 1, y: 1 });
    injector.inject(button(true, 2, 3));
    assert.deepEqual(calls, ['move(1,1)', 'move(2,3)', 'settle(2,3)', 'toggle("down","left")']);
  });

  it('scrolls in the direction of the page and scales a notch for Windows', () => {
    const wheel: RemoteInput = { type: 'wheel', dx: 10, dy: 100, mods: NONE, origin: 'other' };
    const mac = setup('darwin');
    mac.injector.inject(wheel);
    assert.deepEqual(mac.calls, ['scroll(-10,-100)']);
    const win = setup('win32');
    win.injector.inject(wheel);
    assert.deepEqual(win.calls, ['scroll(-12,-120)']);
  });

  it('holds Ctrl only around a zooming scroll', () => {
    const { injector, calls } = setup('win32');
    injector.inject({
      type: 'wheel',
      dx: 0,
      dy: -100,
      mods: { ...NONE, ctrl: true },
      origin: 'other',
    });
    assert.deepEqual(calls, ['key("control","down")', 'scroll(0,120)', 'key("control","up")']);
    assert.equal(injector.isHolding(), false);
  });

  it('types Cyrillic as Unicode on both platforms', () => {
    const mac = setup('darwin');
    mac.injector.inject({ type: 'text', text: 'ёж' });
    assert.deepEqual(mac.calls, ['type("ёж")']);
    const win = setup('win32');
    win.injector.inject({ type: 'text', text: 'ёж' });
    assert.deepEqual(win.calls, ['unicode(1105)', 'unicode(1078)']);
  });

  it('sends a surrogate pair to Windows and skips it on macOS', () => {
    const win = setup('win32');
    win.injector.inject({ type: 'text', text: 'a😀' });
    assert.deepEqual(win.calls, ['unicode(97)', 'unicode(55357)', 'unicode(56832)']);
    const mac = setup('darwin');
    mac.injector.inject({ type: 'text', text: 'a😀' });
    assert.deepEqual(mac.calls, ['type("a")']);
  });

  it('never types control characters', () => {
    const { injector, calls } = setup('win32');
    injector.inject({ type: 'text', text: '\n\u0000\u001b\u007f' });
    assert.deepEqual(calls, []);
  });

  it('maps a shortcut to the modifier of this computer', () => {
    const { injector, calls } = setup('darwin');
    injector.inject({ type: 'key', key: 'c', mods: { ...NONE, ctrl: true }, origin: 'other' });
    assert.deepEqual(calls, ['tap("c",["command"])']);
  });

  it('skips a key the native module cannot press on macOS', () => {
    const { injector, calls } = setup('darwin');
    injector.inject({ type: 'key', key: 'insert', mods: NONE, origin: 'other' });
    assert.deepEqual(calls, []);
  });
});
