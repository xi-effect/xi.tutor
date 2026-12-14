import { describe, expect, it } from 'vitest';
import {
  REMOTE_CONTROL_TOPIC,
  decodeRemoteControl,
  encodeRemoteControl,
  isLossyInput,
  type RemoteControlMessage,
} from '../protocol';

const MODS = { shift: false, ctrl: false, alt: false, meta: false };

function raw(value: unknown): Uint8Array {
  return new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value));
}

describe('remote control protocol', () => {
  it('round-trips every message', () => {
    const messages: RemoteControlMessage[] = [
      { type: 'state', available: true, sid: 'sid-1', controller: 'alice', paused: false },
      { type: 'state', available: true, sid: null, controller: null, paused: false },
      { type: 'state', available: false, sid: null, controller: null, paused: false },
      { type: 'request' },
      { type: 'deny' },
      { type: 'release', sid: 'sid-1' },
      { type: 'ping', sid: 'sid-1' },
      { type: 'input', sid: 'sid-1', seq: 7, at: 1234, input: { type: 'move', x: 0.5, y: 0.25 } },
      { type: 'input', sid: 'sid-1', seq: 8, at: 1240, input: { type: 'text', text: 'ёж 😀' } },
      {
        type: 'input',
        sid: 'sid-1',
        seq: 9,
        at: 1250,
        input: { type: 'key', key: 'c', mods: { ...MODS, ctrl: true }, origin: 'other' },
      },
      { type: 'clipboard', sid: 'sid-1', text: 'привет' },
    ];
    for (const message of messages) {
      expect(decodeRemoteControl(encodeRemoteControl(message))).toEqual(message);
    }
  });

  it('is not the topic of the first version: old clients are not mixed in', () => {
    expect(REMOTE_CONTROL_TOPIC).toBe('sovlium.remote-control.v2');
  });

  it('rejects anything that is not a message', () => {
    expect(decodeRemoteControl(raw('not json'))).toBeNull();
    expect(decodeRemoteControl(raw('null'))).toBeNull();
    expect(decodeRemoteControl(raw([{ type: 'request' }]))).toBeNull();
    expect(decodeRemoteControl(raw({ type: 'grant', controller: 'mallory' }))).toBeNull();
    expect(decodeRemoteControl(raw({}))).toBeNull();
    expect(decodeRemoteControl(new Uint8Array(0))).toBeNull();
  });

  it('accepts copied text and rejects text past the limit', () => {
    const text = 'я'.repeat(4000);
    expect(decodeRemoteControl(raw({ type: 'clipboard', sid: 'sid-1', text }))).toEqual({
      type: 'clipboard',
      sid: 'sid-1',
      text,
    });
    expect(
      decodeRemoteControl(raw({ type: 'clipboard', sid: 'sid-1', text: 'x'.repeat(100_001) })),
    ).toBeNull();
    expect(decodeRemoteControl(raw({ type: 'clipboard', sid: '', text: 'a' }))).toBeNull();
  });

  it('rejects an oversized payload without parsing it', () => {
    const big = raw({
      type: 'input',
      sid: 's',
      seq: 1,
      at: 1,
      input: { type: 'text', text: 'x'.repeat(4000) },
    });
    expect(decodeRemoteControl(big)).toBeNull();
  });

  it('rejects a state that names a controller without a session, and the reverse', () => {
    const base = { type: 'state', available: true, paused: false };
    expect(decodeRemoteControl(raw({ ...base, sid: null, controller: 'alice' }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, sid: 'sid-1', controller: null }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, sid: 'sid-1' }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, sid: 5, controller: 'alice' }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, sid: '', controller: '' }))).toBeNull();
    expect(
      decodeRemoteControl(raw({ ...base, sid: 'x'.repeat(129), controller: 'alice' })),
    ).toBeNull();
  });

  it('reads flags strictly: anything but true is false', () => {
    expect(
      decodeRemoteControl(
        raw({ type: 'state', available: 'yes', paused: 1, sid: null, controller: null }),
      ),
    ).toEqual({ type: 'state', available: false, sid: null, controller: null, paused: false });
  });

  it('rejects input without a session, a valid number or a known kind', () => {
    const input = { type: 'move', x: 0.5, y: 0.5 };
    const base = { type: 'input', sid: 'sid-1', seq: 1, at: 0, input };
    expect(decodeRemoteControl(raw(base))).not.toBeNull();

    expect(decodeRemoteControl(raw({ ...base, sid: undefined }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, sid: '' }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, seq: -1 }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, seq: 1.5 }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, seq: '1' }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, seq: 2 ** 60 }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, at: -5 }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, at: null }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, input: null }))).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, input: 'move' }))).toBeNull();
    expect(
      decodeRemoteControl(raw({ ...base, input: { type: 'exec', command: 'rm' } })),
    ).toBeNull();
    expect(decodeRemoteControl(raw({ ...base, input: { x: 1 } }))).toBeNull();
  });

  it('rejects a release or a ping that names no session', () => {
    expect(decodeRemoteControl(raw({ type: 'release' }))).toBeNull();
    expect(decodeRemoteControl(raw({ type: 'ping', sid: 42 }))).toBeNull();
  });

  it('sends only pointer moves and scrolling on the lossy channel', () => {
    expect(isLossyInput({ type: 'move', x: 0, y: 0 })).toBe(true);
    expect(isLossyInput({ type: 'wheel', dx: 0, dy: 1, mods: MODS, origin: 'mac' })).toBe(true);
    expect(isLossyInput({ type: 'text', text: 'a' })).toBe(false);
    expect(isLossyInput({ type: 'key', key: 'enter', mods: MODS, origin: 'mac' })).toBe(false);
    expect(
      isLossyInput({
        type: 'button',
        x: 0,
        y: 0,
        button: 'left',
        down: false,
        clicks: 1,
        mods: MODS,
        origin: 'mac',
      }),
    ).toBe(false);
  });
});
