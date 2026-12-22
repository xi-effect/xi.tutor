import { describe, expect, it, vi } from 'vitest';
import type { RemoteInput } from 'common.platform';
import { RemoteControlHostSession } from '../hostSession';
import {
  CONNECT_TIMEOUT_MS,
  CONTROLLER_LOST_MS,
  CONTROLLER_QUIET_MS,
  MAX_INPUT_LAG_MS,
  type RemoteControlMessage,
} from '../protocol';

const MOVE: RemoteInput = { type: 'move', x: 0.5, y: 0.5 };
const TEXT: RemoteInput = { type: 'text', text: 'я' };
const MODS = { shift: false, ctrl: false, alt: false, meta: false };
const PRESS: RemoteInput = {
  type: 'button',
  x: 0.1,
  y: 0.2,
  button: 'left',
  down: true,
  clicks: 1,
  mods: MODS,
  origin: 'other',
};

type Published = { message: RemoteControlMessage; to?: string[] };

function createHost(clipboard?: { read(): Promise<string>; write(text: string): Promise<void> }) {
  let now = 1000;
  let sessions = 0;
  let activation: boolean | Promise<boolean> = true;
  const published: Published[] = [];
  const injected: RemoteInput[] = [];
  const present = new Set(['alice', 'bob', 'carol']);
  const calls = { activate: 0, deactivate: 0, release: 0 };

  const session = new RemoteControlHostSession({
    publish: (message, to) => published.push({ message, to }),
    activate: async () => {
      calls.activate += 1;
      return activation;
    },
    deactivate: () => {
      calls.deactivate += 1;
    },
    inject: (input) => injected.push(input),
    releaseInput: () => {
      calls.release += 1;
    },
    isPresent: (identity) => present.has(identity),
    now: () => now,
    createSessionId: () => `sid-${(sessions += 1)}`,
    ...(clipboard ? { readClipboard: clipboard.read, writeClipboard: clipboard.write } : {}),
  });

  let seq = 0;
  const host = {
    session,
    published,
    injected,
    calls,
    present,
    advance(ms: number) {
      now += ms;
    },
    setActivation(value: boolean | Promise<boolean>) {
      activation = value;
    },
    /** Lets the answer of the shell arrive. */
    settle: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
    lastState() {
      const states = published.filter((entry) => entry.message.type === 'state');
      return states[states.length - 1];
    },
    input(sender: string, input: RemoteInput, sid = 'sid-1', at = 0) {
      seq += 1;
      session.handleMessage(sender, { type: 'input', sid, seq, at, input });
    },
    /** Grants control to `identity` and lets them confirm it. */
    async start(identity = 'alice', sid = 'sid-1') {
      session.setAvailable(true);
      session.grant(identity);
      session.handleMessage(identity, { type: 'ping', sid });
      await host.settle();
    },
  };
  return host;
}

describe('RemoteControlHostSession: access', () => {
  it('is off by default and injects nothing', () => {
    const host = createHost();
    host.input('alice', PRESS);
    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1' });

    expect(host.session.getSnapshot()).toMatchObject({
      available: false,
      phase: 'idle',
      controller: null,
    });
    expect(host.injected).toEqual([]);
    expect(host.calls.activate).toBe(0);
  });

  it('cannot be granted without a shared screen or to someone outside the call', () => {
    const host = createHost();
    host.session.grant('alice');
    expect(host.session.getSnapshot().phase).toBe('idle');

    host.session.setAvailable(true);
    host.session.grant('mallory');
    expect(host.session.getSnapshot().phase).toBe('idle');
  });

  it('injects nothing until the chosen participant confirms the grant', async () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.grant('alice');

    expect(host.session.getSnapshot()).toMatchObject({ phase: 'connecting', controller: 'alice' });
    expect(host.lastState().message).toEqual({
      type: 'state',
      available: true,
      sid: 'sid-1',
      controller: 'alice',
      paused: false,
      connecting: true,
    });
    expect(host.calls.activate).toBe(0);

    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1' });
    expect(host.session.getSnapshot().phase).toBe('connecting');
    // The shell has not answered yet.
    host.input('alice', PRESS);
    expect(host.injected).toEqual([]);

    await host.settle();
    host.input('alice', TEXT);
    expect(host.injected).toEqual([TEXT]);
  });

  it('ignores input from everyone but the controller, whatever the payload says', async () => {
    const host = createHost();
    await host.start('alice');

    host.input('bob', PRESS, 'sid-1');
    host.session.handleMessage('bob', { type: 'ping', sid: 'sid-1' });
    host.session.handleMessage('bob', { type: 'release', sid: 'sid-1' });

    expect(host.injected).toEqual([]);
    expect(host.session.getSnapshot()).toMatchObject({ phase: 'active', controller: 'alice' });
  });

  it('ignores input of an earlier session', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.revoke();
    host.session.grant('alice');
    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-2' });
    await host.settle();

    host.input('alice', PRESS, 'sid-1');
    expect(host.injected).toEqual([]);
    host.input('alice', TEXT, 'sid-2');
    expect(host.injected).toEqual([TEXT]);
  });

  it('does not confirm a grant with a ping of another session', () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.grant('alice');
    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-0' });
    expect(host.session.getSnapshot().phase).toBe('connecting');
  });
});

describe('RemoteControlHostSession: taking control back', () => {
  it('stops injection in the same call', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.revoke();

    expect(host.calls.deactivate).toBe(1);
    expect(host.session.getSnapshot()).toMatchObject({
      phase: 'idle',
      controller: null,
      ended: { controller: 'alice', reason: 'revoked' },
    });
    expect(host.lastState().message).toMatchObject({ sid: null, controller: null });

    host.input('alice', PRESS);
    expect(host.injected).toEqual([]);
  });

  it('revokes the previous controller the moment someone else is chosen', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.grant('bob');

    expect(host.calls.deactivate).toBe(1);
    expect(host.session.getSnapshot()).toMatchObject({
      phase: 'connecting',
      controller: 'bob',
      ended: { controller: 'alice', reason: 'replaced' },
    });
    host.input('alice', PRESS, 'sid-1');
    host.input('alice', PRESS, 'sid-2');
    expect(host.injected).toEqual([]);

    host.session.handleMessage('bob', { type: 'ping', sid: 'sid-2' });
    await host.settle();
    host.input('bob', TEXT, 'sid-2');
    expect(host.injected).toEqual([TEXT]);
  });

  it('ends when the controller hands control back', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.handleMessage('alice', { type: 'release', sid: 'sid-0' });
    expect(host.session.getSnapshot().phase).toBe('active');

    host.session.handleMessage('alice', { type: 'release', sid: 'sid-1' });
    expect(host.session.getSnapshot().ended).toEqual({ controller: 'alice', reason: 'released' });
    expect(host.calls.deactivate).toBe(1);
  });

  it('ends when the controller leaves the call', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.participantLeft('bob');
    expect(host.session.getSnapshot().phase).toBe('active');

    host.session.participantLeft('alice');
    expect(host.session.getSnapshot()).toMatchObject({
      phase: 'idle',
      ended: { controller: 'alice', reason: 'left' },
    });
    expect(host.calls.deactivate).toBe(1);
  });

  it('ends when the screen share stops', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.setAvailable(false);

    expect(host.session.getSnapshot()).toMatchObject({
      available: false,
      phase: 'idle',
      ended: { controller: 'alice', reason: 'unavailable' },
    });
    expect(host.calls.deactivate).toBe(1);
    expect(host.lastState().message).toMatchObject({ available: false, controller: null });
  });

  it('ends when this computer leaves the call', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.disconnected();

    expect(host.session.getSnapshot()).toMatchObject({
      available: false,
      phase: 'idle',
      ended: { controller: 'alice', reason: 'disconnected' },
    });
    expect(host.calls.deactivate).toBe(1);
  });

  it('ends and tells the room when the call UI goes away', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.shutdown();

    expect(host.calls.deactivate).toBe(1);
    expect(host.lastState().message).toMatchObject({ available: false, sid: null });
  });

  it('ends on the system-wide shortcut and on a stop by the shell', async () => {
    const byShortcut = createHost();
    await byShortcut.start('alice');
    byShortcut.session.nativeStopped(true);
    expect(byShortcut.session.getSnapshot().ended?.reason).toBe('shortcut');

    const byShell = createHost();
    await byShell.start('alice');
    byShell.session.nativeStopped(false);
    expect(byShell.session.getSnapshot().ended?.reason).toBe('system');
  });

  it('does not need a new confirmation to stay off: nothing restarts on its own', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.revoke();
    const activations = host.calls.activate;

    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1' });
    host.advance(1000);
    host.session.tick();
    await host.settle();

    expect(host.session.getSnapshot().phase).toBe('idle');
    expect(host.calls.activate).toBe(activations);
  });
});

describe('RemoteControlHostSession: pause', () => {
  it('stops input while paused and continues after resume', async () => {
    const host = createHost();
    await host.start('alice');
    host.session.pause();

    expect(host.calls.deactivate).toBe(1);
    expect(host.lastState().message).toMatchObject({ controller: 'alice', paused: true });
    host.input('alice', PRESS);
    expect(host.injected).toEqual([]);

    host.session.resume();
    expect(host.lastState().message).toMatchObject({ paused: false });
    host.input('alice', PRESS);
    // Not before the shell confirms.
    expect(host.injected).toEqual([]);
    await host.settle();
    host.input('alice', TEXT);
    expect(host.injected).toEqual([TEXT]);
  });

  it('ignores an answer of the shell that arrives after the pause', async () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.grant('alice');
    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1' });
    host.session.pause();
    await host.settle();

    host.input('alice', PRESS);
    expect(host.injected).toEqual([]);
    expect(host.session.getSnapshot().phase).toBe('paused');
  });
});

describe('RemoteControlHostSession: order and staleness of input', () => {
  it('drops replays and input that arrives out of order', async () => {
    const host = createHost();
    await host.start('alice');
    const send = (seq: number, input: RemoteInput) =>
      host.session.handleMessage('alice', { type: 'input', sid: 'sid-1', seq, at: 0, input });

    send(1, PRESS);
    send(1, PRESS);
    send(3, TEXT);
    send(2, PRESS);
    expect(host.injected).toEqual([PRESS, TEXT]);
  });

  it('drops a pointer move that was overtaken by a click or a newer move', async () => {
    const host = createHost();
    await host.start('alice');
    const send = (seq: number, input: RemoteInput) =>
      host.session.handleMessage('alice', { type: 'input', sid: 'sid-1', seq, at: 0, input });

    send(5, PRESS);
    send(4, MOVE);
    send(7, MOVE);
    send(6, MOVE);
    // A reliable event is not held back by a newer move.
    send(8, TEXT);
    expect(host.injected).toEqual([PRESS, MOVE, TEXT]);
  });

  it('does not apply input that waited out a network stall', async () => {
    const host = createHost();
    await host.start('alice');
    const send = (seq: number, at: number, input: RemoteInput) =>
      host.session.handleMessage('alice', { type: 'input', sid: 'sid-1', seq, at, input });

    send(1, 0, PRESS);
    host.advance(100);
    send(2, 100, MOVE);
    // Sent at 200, delivered five seconds later in a burst.
    host.advance(100 + MAX_INPUT_LAG_MS + 3000);
    send(3, 200, MOVE);
    send(4, 210, TEXT);

    expect(host.injected).toEqual([PRESS, MOVE]);
    // A late release is not applied, but what an earlier press holds is lifted.
    expect(host.calls.release).toBe(1);

    // Fresh input is applied again.
    send(5, 200 + MAX_INPUT_LAG_MS + 3000, TEXT);
    expect(host.injected).toEqual([PRESS, MOVE, TEXT]);
  });
});

describe('RemoteControlHostSession: timeouts', () => {
  it('gives up on a grant nobody confirmed', () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.grant('alice');
    host.advance(CONNECT_TIMEOUT_MS - 1);
    host.session.tick();
    expect(host.session.getSnapshot().phase).toBe('connecting');

    host.advance(1);
    host.session.tick();
    expect(host.session.getSnapshot()).toMatchObject({
      phase: 'idle',
      ended: { controller: 'alice', reason: 'no-response' },
    });
  });

  it('lifts held buttons when the controller goes silent, then ends control', async () => {
    const host = createHost();
    await host.start('alice');
    host.input('alice', PRESS);

    host.advance(CONTROLLER_QUIET_MS);
    host.session.tick();
    expect(host.calls.release).toBe(1);
    expect(host.session.getSnapshot()).toMatchObject({ phase: 'active', quiet: true });

    // Lifted once, not on every tick.
    host.advance(1000);
    host.session.tick();
    expect(host.calls.release).toBe(1);

    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1' });
    expect(host.session.getSnapshot().quiet).toBe(false);

    host.advance(CONTROLLER_LOST_MS);
    host.session.tick();
    expect(host.session.getSnapshot()).toMatchObject({
      phase: 'idle',
      ended: { controller: 'alice', reason: 'timeout' },
    });
    expect(host.calls.deactivate).toBe(1);
  });

  it('keeps the lease of the shell alive while control is active', async () => {
    const host = createHost();
    await host.start('alice');
    const before = host.calls.activate;

    host.advance(1000);
    host.session.tick();
    expect(host.calls.activate).toBe(before + 1);

    host.session.pause();
    host.advance(1000);
    host.session.tick();
    expect(host.calls.activate).toBe(before + 1);
  });

  it('ends when the shell refuses to inject or stops renewing', async () => {
    const refused = createHost();
    refused.setActivation(false);
    await refused.start('alice');
    expect(refused.session.getSnapshot().ended).toEqual({ controller: 'alice', reason: 'system' });

    const expired = createHost();
    await expired.start('alice');
    expired.setActivation(false);
    expired.advance(1000);
    expired.session.tick();
    await expired.settle();
    expect(expired.session.getSnapshot().ended).toEqual({ controller: 'alice', reason: 'system' });

    const failed = createHost();
    failed.setActivation(Promise.reject(new Error('ipc')));
    await failed.start('alice');
    expect(failed.session.getSnapshot().ended?.reason).toBe('system');
  });

  it('lifts held buttons when the connection is interrupted', async () => {
    const host = createHost();
    host.session.connectionInterrupted();
    expect(host.calls.release).toBe(0);

    await host.start('alice');
    host.session.connectionInterrupted();
    expect(host.calls.release).toBe(1);
    expect(host.session.getSnapshot().phase).toBe('active');
  });
});

describe('RemoteControlHostSession: requests and announcements', () => {
  it('asks the sharer and never grants on its own', () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.handleMessage('alice', { type: 'request' });

    expect(host.session.getSnapshot()).toMatchObject({ phase: 'idle', pending: 'alice' });
    expect(host.calls.activate).toBe(0);

    host.session.deny();
    expect(host.session.getSnapshot().pending).toBeNull();
    expect(host.published[host.published.length - 1]).toEqual({
      message: { type: 'deny' },
      to: ['alice'],
    });
  });

  it('turns down requests while someone else is asking or in control', async () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.handleMessage('alice', { type: 'request' });
    host.session.handleMessage('bob', { type: 'request' });
    expect(host.session.getSnapshot().pending).toBe('alice');
    expect(host.published[host.published.length - 1]).toEqual({
      message: { type: 'deny' },
      to: ['bob'],
    });

    host.session.grant('alice');
    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1' });
    await host.settle();
    host.session.handleMessage('carol', { type: 'request' });
    expect(host.session.getSnapshot()).toMatchObject({ controller: 'alice', pending: null });
    expect(host.published[host.published.length - 1]).toEqual({
      message: { type: 'deny' },
      to: ['carol'],
    });
  });

  it('answers a request with its state when there is nothing to control', () => {
    const host = createHost();
    host.session.handleMessage('alice', { type: 'request' });
    expect(host.session.getSnapshot().pending).toBeNull();
    expect(host.published).toEqual([
      {
        message: { type: 'state', available: false, sid: null, controller: null, paused: false },
        to: ['alice'],
      },
    ]);
  });

  it('forgets a request when its author leaves or the share stops', () => {
    const host = createHost();
    host.session.setAvailable(true);
    host.session.handleMessage('alice', { type: 'request' });
    host.session.participantLeft('alice');
    expect(host.session.getSnapshot().pending).toBeNull();

    host.session.handleMessage('bob', { type: 'request' });
    host.session.setAvailable(false);
    expect(host.session.getSnapshot().pending).toBeNull();
  });

  it('repeats its state for late joiners', () => {
    const host = createHost();
    host.session.setAvailable(true);
    const before = host.published.length;

    host.session.participantJoined('carol');
    expect(host.published[before]).toMatchObject({ to: ['carol'] });

    host.advance(2000);
    host.session.tick();
    expect(host.published[before + 1]).toMatchObject({
      message: { type: 'state', available: true },
      to: undefined,
    });
  });

  it('notifies subscribers and survives a re-subscription', () => {
    const host = createHost();
    let calls = 0;
    const unsubscribe = host.session.subscribe(() => {
      calls += 1;
    });
    host.session.setAvailable(true);
    expect(calls).toBe(1);

    unsubscribe();
    host.session.shutdown();
    host.session.subscribe(() => {
      calls += 1;
    });
    host.session.setAvailable(true);
    expect(calls).toBe(2);
  });

  it('sends copied text to the controller and pastes only after their text is on this computer', async () => {
    let board = '';
    let releaseWrite!: () => void;
    const host = createHost({
      read: async () => board,
      write: (text) =>
        new Promise((resolve) => {
          releaseWrite = () => {
            board = text;
            resolve();
          };
        }),
    });
    await host.start();

    vi.useFakeTimers();
    try {
      const copy: RemoteInput = {
        type: 'key',
        key: 'c',
        mods: { ...MODS, meta: true },
        origin: 'mac',
      };
      board = 'привет';
      host.input('alice', copy);
      expect(host.injected).toEqual([copy]);

      await vi.advanceTimersByTimeAsync(150);
      expect(host.published.filter((entry) => entry.message.type === 'clipboard')).toEqual([
        {
          message: { type: 'clipboard', sid: 'sid-1', text: 'привет' },
          to: ['alice'],
        },
      ]);

      host.session.handleMessage('alice', {
        type: 'clipboard',
        sid: 'sid-1',
        text: 'from student',
      });
      const paste: RemoteInput = {
        type: 'key',
        key: 'v',
        mods: { ...MODS, meta: true },
        origin: 'mac',
      };
      host.input('alice', paste);
      expect(host.injected).toEqual([copy]);

      releaseWrite();
      await vi.advanceTimersByTimeAsync(0);
      expect(board).toBe('from student');
      expect(host.injected).toEqual([copy, paste]);
    } finally {
      vi.useRealTimers();
    }
  });
});

it('ends a paused grant on a system stop', async () => {
  const host = createHost();
  await host.start();
  host.session.pause();
  host.session.nativeStopped(false);
  host.session.resume();
  expect(host.lastState().message).toMatchObject({ controller: null, sid: null });
  expect(host.session.getSnapshot().ended?.reason).toBe('system');
});

it('keeps a stationary drag while confirmed and releases a missed button-up', async () => {
  const host = createHost();
  await host.start();
  host.input('alice', PRESS);
  for (let second = 0; second < 8; second++) {
    host.advance(1000);
    host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1', holding: true });
    host.session.tick();
  }
  expect(host.calls.release).toBe(0);
  host.session.handleMessage('alice', { type: 'ping', sid: 'sid-1', holding: false });
  expect(host.calls.release).toBe(1);
});
