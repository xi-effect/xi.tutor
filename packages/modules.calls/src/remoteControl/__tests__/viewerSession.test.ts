import { describe, expect, it } from 'vitest';
import type { RemoteInput } from 'common.platform';
import { RemoteControlHostSession } from '../hostSession';
import {
  HOST_LOST_MS,
  type RemoteControlMessage,
  type RemoteControlStateMessage,
} from '../protocol';
import { RemoteControlViewerSession } from '../viewerSession';

const MOVE: RemoteInput = { type: 'move', x: 0.25, y: 0.75 };
const TEXT: RemoteInput = { type: 'text', text: 'привет' };

type Sent = { to: string; message: RemoteControlMessage; reliable: boolean };

function state(patch: Partial<RemoteControlStateMessage> = {}): RemoteControlStateMessage {
  return { type: 'state', available: true, sid: null, controller: null, paused: false, ...patch };
}

function createViewer(identity = 'alice', requirePlayer = false) {
  let now = 5000;
  const sent: Sent[] = [];
  const session = new RemoteControlViewerSession({
    requirePlayer,
    publish: (to, message, reliable) => {
      sent.push({ to, message, reliable });
    },
    now: () => now,
    localIdentity: () => identity,
  });
  return {
    session,
    sent,
    advance(ms: number) {
      now += ms;
    },
    view: (host = 'tutor') => session.getSnapshot()[host],
    granted(sid = 'sid-1', host = 'tutor') {
      session.handleMessage(host, state({ sid, controller: identity }));
    },
  };
}

describe('RemoteControlViewerSession', () => {
  it('knows nothing about a sharer that has not announced itself', () => {
    const viewer = createViewer();
    expect(viewer.view()).toBeUndefined();
    viewer.session.request('tutor');
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);
    expect(viewer.sent).toEqual([]);
  });

  it('confirms a new session even when the previous one was not closed here first', () => {
    const viewer = createViewer();
    viewer.granted('sid-1');
    viewer.sent.length = 0;

    viewer.granted('sid-2');

    expect(viewer.view()).toMatchObject({ controlling: true });
    expect(viewer.sent).toEqual([
      { to: 'tutor', message: { type: 'ping', sid: 'sid-2', holding: false }, reliable: true },
    ]);
  });

  it('confirms a grant at once and then keeps saying it is there', () => {
    const viewer = createViewer();
    viewer.granted();

    expect(viewer.view()).toMatchObject({ controlling: true, paused: false, controller: 'alice' });
    expect(viewer.sent).toEqual([
      { to: 'tutor', message: { type: 'ping', sid: 'sid-1', holding: false }, reliable: true },
    ]);

    viewer.advance(999);
    viewer.session.tick();
    expect(viewer.sent).toHaveLength(1);
    viewer.advance(1);
    viewer.session.tick();
    expect(viewer.sent).toHaveLength(2);

    // A repeated state is not a new grant.
    viewer.granted();
    expect(viewer.sent).toHaveLength(2);
  });

  it('numbers input, sends moves on the lossy channel and the rest reliably', () => {
    const viewer = createViewer();
    viewer.granted();
    viewer.sent.length = 0;

    viewer.advance(40);
    expect(viewer.session.sendInput('tutor', MOVE)).toBe(true);
    viewer.advance(10);
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(true);

    expect(viewer.sent).toEqual([
      {
        to: 'tutor',
        message: { type: 'input', sid: 'sid-1', seq: 1, at: 40, input: MOVE },
        reliable: false,
      },
      {
        to: 'tutor',
        message: { type: 'input', sid: 'sid-1', seq: 2, at: 50, input: TEXT },
        reliable: true,
      },
    ]);
  });

  it('sends nothing without control, while paused, or to another sharer', () => {
    const viewer = createViewer();
    viewer.session.handleMessage('tutor', state());
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);

    viewer.session.handleMessage('tutor', state({ sid: 'sid-1', controller: 'bob' }));
    expect(viewer.view()).toMatchObject({ controlling: false, controller: 'bob' });
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);

    viewer.session.handleMessage(
      'tutor',
      state({ sid: 'sid-2', controller: 'alice', paused: true }),
    );
    expect(viewer.view()).toMatchObject({ controlling: true, paused: true });
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);
    expect(viewer.session.sendInput('someone', TEXT)).toBe(false);

    expect(viewer.sent.filter((entry) => entry.message.type === 'input')).toEqual([]);
  });

  it('stops when the sharer takes control back or stops sharing', () => {
    const revoked = createViewer();
    revoked.granted();
    revoked.session.handleMessage('tutor', state());
    expect(revoked.view()).toMatchObject({ controlling: false, notice: 'revoked' });
    expect(revoked.session.sendInput('tutor', TEXT)).toBe(false);

    const ended = createViewer();
    ended.granted();
    ended.session.handleMessage('tutor', state({ available: false }));
    expect(ended.view()).toMatchObject({ available: false, controlling: false, notice: 'ended' });

    ended.advance(6000);
    ended.session.tick();
    expect(ended.view().notice).toBeNull();
  });

  it('stops when control goes to someone else', () => {
    const viewer = createViewer();
    viewer.granted();
    viewer.session.handleMessage('tutor', state({ sid: 'sid-2', controller: 'bob' }));
    expect(viewer.view()).toMatchObject({
      controlling: false,
      controller: 'bob',
      notice: 'revoked',
    });
  });

  it('hands control back and does not take it again from an outdated state', () => {
    const viewer = createViewer();
    viewer.granted();
    viewer.sent.length = 0;
    viewer.session.release('tutor');

    expect(viewer.sent).toEqual([
      { to: 'tutor', message: { type: 'release', sid: 'sid-1' }, reliable: true },
    ]);
    expect(viewer.view()).toMatchObject({ controlling: false, controller: null, notice: null });
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);

    // Sent by the sharer before the release reached it.
    viewer.granted('sid-1');
    expect(viewer.view().controlling).toBe(false);
    viewer.advance(1000);
    viewer.session.tick();
    expect(viewer.sent).toHaveLength(1);

    // A new grant is a new session.
    viewer.session.handleMessage('tutor', state());
    viewer.granted('sid-2');
    expect(viewer.view().controlling).toBe(true);
  });

  it('restarts the numbering with every session', () => {
    const viewer = createViewer();
    viewer.granted('sid-1');
    viewer.session.sendInput('tutor', TEXT);
    viewer.session.sendInput('tutor', TEXT);
    viewer.session.handleMessage('tutor', state());
    viewer.advance(500);
    viewer.granted('sid-2');
    viewer.sent.length = 0;
    viewer.advance(20);
    viewer.session.sendInput('tutor', TEXT);

    expect(viewer.sent[0].message).toEqual({
      type: 'input',
      sid: 'sid-2',
      seq: 1,
      at: 20,
      input: TEXT,
    });
  });

  it('asks for control once and shows the answer for a while', () => {
    const viewer = createViewer();
    viewer.session.handleMessage('tutor', state());
    viewer.session.request('tutor');
    viewer.session.request('tutor');

    expect(viewer.sent).toEqual([{ to: 'tutor', message: { type: 'request' }, reliable: true }]);
    expect(viewer.view().request).toBe('pending');

    viewer.session.handleMessage('tutor', { type: 'deny' });
    expect(viewer.view().request).toBe('denied');
    viewer.advance(4000);
    viewer.session.tick();
    expect(viewer.view().request).toBeNull();
  });

  it('does not ask when there is nothing to ask for', () => {
    const viewer = createViewer();
    viewer.session.handleMessage('tutor', state({ available: false }));
    viewer.session.request('tutor');
    viewer.session.handleMessage('tutor', state({ sid: 'sid-1', controller: 'bob' }));
    viewer.session.request('tutor');
    expect(viewer.sent).toEqual([]);

    // A denial nobody asked for changes nothing.
    viewer.session.handleMessage('tutor', { type: 'deny' });
    expect(viewer.view().request).toBeNull();
  });

  it('forgets a request that got no answer or lost its point', () => {
    const waiting = createViewer();
    waiting.session.handleMessage('tutor', state());
    waiting.session.request('tutor');
    waiting.advance(60_000);
    // The sharer is still there.
    waiting.session.handleMessage('tutor', state());
    waiting.session.tick();
    expect(waiting.view().request).toBeNull();

    const overtaken = createViewer();
    overtaken.session.handleMessage('tutor', state());
    overtaken.session.request('tutor');
    overtaken.session.handleMessage('tutor', state({ sid: 'sid-1', controller: 'bob' }));
    expect(overtaken.view().request).toBeNull();
  });

  it('stops sending when the sharer goes silent', () => {
    const viewer = createViewer();
    viewer.granted();
    viewer.advance(HOST_LOST_MS);
    viewer.session.tick();

    expect(viewer.view()).toMatchObject({ available: false, controlling: false, notice: 'lost' });
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);
  });

  it('stops on a lost connection and continues the same session when it is back', () => {
    const viewer = createViewer();
    viewer.granted();
    viewer.session.sendInput('tutor', TEXT);
    viewer.session.connectionInterrupted();

    expect(viewer.view()).toMatchObject({ controlling: false, notice: 'lost' });
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);

    viewer.sent.length = 0;
    viewer.granted('sid-1');
    expect(viewer.view()).toMatchObject({ controlling: true, notice: null });
    viewer.session.sendInput('tutor', TEXT);
    // The sharer would drop a number it has already seen.
    expect(viewer.sent.map((entry) => entry.message)).toMatchObject([
      { type: 'ping', sid: 'sid-1', holding: false },
      { type: 'input', seq: 2 },
    ]);
  });

  it('forgets a sharer who left and everyone after leaving the call', () => {
    const viewer = createViewer();
    viewer.granted();
    viewer.session.participantLeft('tutor');
    expect(viewer.view()).toBeUndefined();

    viewer.granted();
    viewer.session.reset();
    expect(viewer.session.getSnapshot()).toEqual({});
    expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);
  });
});

/** Both sides wired together the way LiveKit delivers their messages. */
function createRoom(viewers: string[]) {
  let now = 0;
  const injected: RemoteInput[] = [];
  const peers = new Map<string, RemoteControlViewerSession>();
  const online = new Set(viewers);

  const host = new RemoteControlHostSession({
    publish(message, to) {
      for (const [identity, peer] of peers) {
        if (online.has(identity) && (!to || to.includes(identity))) {
          peer.handleMessage('tutor', message);
        }
      }
    },
    activate: async () => true,
    deactivate: () => undefined,
    inject: (input) => injected.push(input),
    releaseInput: () => undefined,
    isPresent: (identity) => peers.has(identity),
    now: () => now,
    createSessionId: () => `sid-${now}-${Math.random()}`,
  });

  for (const identity of viewers) {
    peers.set(
      identity,
      new RemoteControlViewerSession({
        publish(to, message) {
          // The sender is whoever LiveKit delivered the packet from.
          if (to === 'tutor' && online.has(identity)) host.handleMessage(identity, message);
        },
        now: () => now,
        localIdentity: () => identity,
      }),
    );
  }

  return {
    host,
    injected,
    online,
    peer: (identity: string) => peers.get(identity) as RemoteControlViewerSession,
    settle: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
    tick(ms: number) {
      now += ms;
      host.tick();
      for (const peer of peers.values()) peer.tick();
    },
  };
}

describe('remote control between a sharer and viewers', () => {
  it('lets only the chosen participant control, and only until control is taken back', async () => {
    const room = createRoom(['alice', 'bob']);
    room.host.setAvailable(true);
    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(false);

    room.host.grant('alice');
    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(false);
    await room.settle();
    expect(room.host.getSnapshot().phase).toBe('active');
    expect(room.peer('alice').getSnapshot().tutor.controlling).toBe(true);
    expect(room.peer('bob').getSnapshot().tutor).toMatchObject({
      controlling: false,
      controller: 'alice',
    });

    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(true);
    expect(room.peer('bob').sendInput('tutor', TEXT)).toBe(false);
    expect(room.injected).toEqual([TEXT]);

    room.host.revoke();
    expect(room.peer('alice').getSnapshot().tutor).toMatchObject({
      controlling: false,
      notice: 'revoked',
    });
    expect(room.peer('alice').sendInput('tutor', MOVE)).toBe(false);
    expect(room.injected).toEqual([TEXT]);
  });

  it('grants control again after it was taken back', async () => {
    const room = createRoom(['alice']);
    room.host.setAvailable(true);
    room.host.grant('alice');
    await room.settle();
    room.host.revoke();
    expect(room.host.getSnapshot().phase).toBe('idle');

    room.injected.length = 0;
    room.host.grant('alice');
    await room.settle();

    expect(room.host.getSnapshot().phase).toBe('active');
    expect(room.peer('alice').getSnapshot().tutor.controlling).toBe(true);
    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(true);
    expect(room.injected).toEqual([TEXT]);
  });

  it('moves control from one participant to another without an overlap', async () => {
    const room = createRoom(['alice', 'bob']);
    room.host.setAvailable(true);
    room.host.grant('alice');
    await room.settle();
    room.host.grant('bob');
    await room.settle();

    expect(room.peer('alice').getSnapshot().tutor.controlling).toBe(false);
    expect(room.peer('bob').getSnapshot().tutor.controlling).toBe(true);
    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(false);
    expect(room.peer('bob').sendInput('tutor', MOVE)).toBe(true);
    expect(room.injected).toEqual([MOVE]);
  });

  it('ends control when the controller loses the connection for good', async () => {
    const room = createRoom(['alice']);
    room.host.setAvailable(true);
    room.host.grant('alice');
    await room.settle();

    room.online.delete('alice');
    for (let second = 0; second < 12; second += 1) room.tick(1000);

    expect(room.host.getSnapshot()).toMatchObject({
      phase: 'idle',
      ended: { controller: 'alice', reason: 'timeout' },
    });
    expect(room.peer('alice').getSnapshot().tutor).toMatchObject({
      controlling: false,
      notice: 'lost',
    });

    // Coming back does not bring control back: the sharer has to grant it again.
    room.online.add('alice');
    room.tick(2000);
    expect(room.peer('alice').getSnapshot().tutor).toMatchObject({
      available: true,
      controlling: false,
    });
    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(false);
    expect(room.injected).toEqual([]);
  });

  it('asks the sharer when a viewer requests control', async () => {
    const room = createRoom(['alice', 'bob']);
    room.host.setAvailable(true);
    room.peer('alice').request('tutor');
    expect(room.host.getSnapshot()).toMatchObject({ phase: 'idle', pending: 'alice' });
    expect(room.peer('alice').sendInput('tutor', TEXT)).toBe(false);

    room.host.deny();
    expect(room.peer('alice').getSnapshot().tutor.request).toBe('denied');
    expect(room.injected).toEqual([]);
  });
});

it('keeps the grant across a player remount and stops confirming a permanently missing player', () => {
  const viewer = createViewer('alice', true);
  viewer.session.setPlayerAvailable('tutor', true);
  viewer.granted();
  viewer.session.setPlayerAvailable('tutor', false);
  viewer.advance(1000);
  viewer.session.tick();
  expect(viewer.sent).toHaveLength(1);
  viewer.session.setPlayerAvailable('tutor', true);
  viewer.session.tick();
  expect(viewer.sent.map(({ message }) => message)).toEqual([
    { type: 'ping', sid: 'sid-1', holding: false },
    { type: 'ping', sid: 'sid-1', holding: false },
  ]);
  expect(viewer.session.sendInput('tutor', TEXT)).toBe(true);
});

it('stops after a reliable publication fails and ignores failures from older grants', () => {
  const viewer = createViewer();
  viewer.granted();
  viewer.granted('sid-2');
  viewer.session.transportFailed('tutor', 'sid-1');
  expect(viewer.session.sendInput('tutor', TEXT)).toBe(true);
  viewer.session.transportFailed('tutor', 'sid-2');
  viewer.granted('sid-2');
  expect(viewer.session.sendInput('tutor', TEXT)).toBe(false);
  expect(viewer.view().notice).toBe('lost');
});
