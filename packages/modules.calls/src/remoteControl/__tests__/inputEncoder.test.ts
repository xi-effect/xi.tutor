import { describe, expect, it } from 'vitest';
import type { RemoteInput } from 'common.platform';
import { InputEncoder, NO_MODIFIERS } from '../inputEncoder';

const SHIFT = { ...NO_MODIFIERS, shift: true };
const CTRL = { ...NO_MODIFIERS, ctrl: true };

function createEncoder() {
  const sent: RemoteInput[] = [];
  const encoder = new InputEncoder((input) => sent.push(input), 'mac');
  return { encoder, sent };
}

function button(
  down: boolean,
  x: number,
  y: number,
  patch: Partial<Extract<RemoteInput, { type: 'button' }>> = {},
): RemoteInput {
  return {
    type: 'button',
    x,
    y,
    button: 'left',
    down,
    clicks: 1,
    mods: NO_MODIFIERS,
    origin: 'mac',
    ...patch,
  };
}

describe('InputEncoder: pointer', () => {
  it('sends at most one move per frame — the latest one', () => {
    const { encoder, sent } = createEncoder();
    encoder.pointerMove({ x: 0.1, y: 0.1 });
    encoder.pointerMove({ x: 0.2, y: 0.2 });
    encoder.pointerMove({ x: 0.3, y: 0.3 });
    expect(sent).toEqual([]);
    expect(encoder.hasPending()).toBe(true);

    encoder.flush();
    expect(sent).toEqual([{ type: 'move', x: 0.3, y: 0.3 }]);
    expect(encoder.hasPending()).toBe(false);

    encoder.flush();
    expect(sent).toHaveLength(1);
  });

  it('sends presses and releases at once, each with its own position', () => {
    const { encoder, sent } = createEncoder();
    encoder.pointerMove({ x: 0.1, y: 0.1 });
    encoder.pointerDown('left', { x: 0.4, y: 0.5 }, SHIFT, 1000);
    // The move before the press is covered by the press itself.
    encoder.flush();
    encoder.pointerMove({ x: 0.6, y: 0.5 });
    encoder.flush();
    encoder.pointerUp('left', { x: 0.7, y: 0.5 }, NO_MODIFIERS);

    expect(sent).toEqual([
      button(true, 0.4, 0.5, { mods: SHIFT }),
      { type: 'move', x: 0.6, y: 0.5 },
      button(false, 0.7, 0.5),
    ]);
    expect(encoder.hasPressed()).toBe(false);
  });

  it('counts a double and a triple click by time and distance', () => {
    const { encoder, sent } = createEncoder();
    const at = { x: 0.5, y: 0.5 };
    const click = (time: number, point = at) => {
      encoder.pointerDown('left', point, NO_MODIFIERS, time);
      encoder.pointerUp('left', point, NO_MODIFIERS);
    };
    click(1000);
    click(1200);
    click(1400);
    // The fourth starts over.
    click(1600);
    // Too late to continue.
    click(2200);
    // Too far to continue.
    click(2300, { x: 0.6, y: 0.5 });

    const counts = sent.map((input) => (input.type === 'button' ? input.clicks : null));
    expect(counts).toEqual([1, 1, 2, 2, 3, 3, 1, 1, 1, 1, 1, 1]);
  });

  it('does not continue a click of another button', () => {
    const { encoder, sent } = createEncoder();
    const at = { x: 0.5, y: 0.5 };
    encoder.pointerDown('left', at, NO_MODIFIERS, 1000);
    encoder.pointerUp('left', at, NO_MODIFIERS);
    encoder.pointerDown('right', at, NO_MODIFIERS, 1100);
    encoder.pointerUp('right', at, NO_MODIFIERS);

    expect(sent[2]).toEqual(button(true, 0.5, 0.5, { button: 'right' }));
    expect(sent[3]).toEqual(button(false, 0.5, 0.5, { button: 'right' }));
  });

  it('ignores a release without a press and a repeated press', () => {
    const { encoder, sent } = createEncoder();
    encoder.pointerUp('left', { x: 0.5, y: 0.5 }, NO_MODIFIERS);
    expect(sent).toEqual([]);

    encoder.pointerDown('left', { x: 0.5, y: 0.5 }, NO_MODIFIERS, 1000);
    encoder.pointerDown('left', { x: 0.6, y: 0.6 }, NO_MODIFIERS, 1010);
    expect(sent).toHaveLength(1);
  });

  it('tracks several buttons independently', () => {
    const { encoder, sent } = createEncoder();
    encoder.pointerDown('left', { x: 0.1, y: 0.1 }, NO_MODIFIERS, 1000);
    encoder.pointerDown('right', { x: 0.2, y: 0.2 }, NO_MODIFIERS, 1050);
    encoder.pointerUp('left', { x: 0.3, y: 0.3 }, NO_MODIFIERS);
    expect(encoder.hasPressed()).toBe(true);
    encoder.pointerUp('right', { x: 0.4, y: 0.4 }, NO_MODIFIERS);
    expect(encoder.hasPressed()).toBe(false);
    expect(
      sent.map((input) => (input.type === 'button' ? [input.button, input.down] : null)),
    ).toEqual([
      ['left', true],
      ['right', true],
      ['left', false],
      ['right', false],
    ]);
  });
});

describe('InputEncoder: releaseAll', () => {
  it('lifts every held button at the last known position, without modifiers', () => {
    const { encoder, sent } = createEncoder();
    encoder.pointerDown('left', { x: 0.1, y: 0.1 }, CTRL, 1000);
    encoder.pointerDown('right', { x: 0.1, y: 0.1 }, CTRL, 1010);
    encoder.pointerMove({ x: 0.8, y: 0.9 });
    encoder.wheel(0, 30, NO_MODIFIERS);
    sent.length = 0;

    encoder.releaseAll();
    expect(sent).toEqual([button(false, 0.8, 0.9), button(false, 0.8, 0.9, { button: 'right' })]);
    expect(encoder.hasPressed()).toBe(false);
    // Nothing is left to be sent after control is over.
    expect(encoder.hasPending()).toBe(false);
    encoder.flush();
    expect(sent).toHaveLength(2);
  });

  it('sends nothing when nothing is held', () => {
    const { encoder, sent } = createEncoder();
    encoder.releaseAll();
    expect(sent).toEqual([]);
  });
});

describe('InputEncoder: wheel', () => {
  it('adds scrolling up within a frame and keeps the direction', () => {
    const { encoder, sent } = createEncoder();
    encoder.wheel(0, 40, NO_MODIFIERS);
    encoder.wheel(-10, 60, NO_MODIFIERS);
    encoder.flush();
    expect(sent).toEqual([{ type: 'wheel', dx: -10, dy: 100, mods: NO_MODIFIERS, origin: 'mac' }]);
  });

  it('carries sub-pixel trackpad deltas over to the next frame', () => {
    const { encoder, sent } = createEncoder();
    encoder.wheel(0, 0.4, NO_MODIFIERS);
    encoder.flush();
    expect(sent).toEqual([]);

    encoder.wheel(0, 0.4, NO_MODIFIERS);
    encoder.flush();
    expect(sent).toEqual([{ type: 'wheel', dx: 0, dy: 1, mods: NO_MODIFIERS, origin: 'mac' }]);
  });

  it('keeps the modifiers for a zoom with Ctrl', () => {
    const { encoder, sent } = createEncoder();
    encoder.wheel(0, -120, CTRL);
    encoder.flush();
    expect(sent).toEqual([{ type: 'wheel', dx: 0, dy: -120, mods: CTRL, origin: 'mac' }]);
  });
});

describe('InputEncoder: keyboard', () => {
  it('passes keys and text through at once and in order', () => {
    const { encoder, sent } = createEncoder();
    encoder.pointerMove({ x: 0.1, y: 0.1 });
    encoder.key({ type: 'text', text: 'п' });
    encoder.key({ type: 'key', key: 'enter', mods: NO_MODIFIERS, origin: 'mac' });
    expect(sent).toEqual([
      { type: 'text', text: 'п' },
      { type: 'key', key: 'enter', mods: NO_MODIFIERS, origin: 'mac' },
    ]);
  });
});
