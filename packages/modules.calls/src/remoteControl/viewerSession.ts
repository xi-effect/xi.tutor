/**
 * Viewer side of remote control as a plain state machine: what every sharer
 * allows, whether the local participant is in control, and the numbering of
 * the input it sends. Works the same in the browser and in the Electron shell.
 */

import type { RemoteInput } from 'common.platform';
import {
  HOST_LOST_MS,
  MAX_CLIPBOARD_CHARS,
  PING_INTERVAL_MS,
  isLossyInput,
  type RemoteControlMessage,
} from './protocol';

/** `revoked` — the sharer took control back; `ended` — the share is over; `lost` — no connection. */
export type ViewerNotice = 'revoked' | 'ended' | 'lost';

export type ViewerHostView = {
  /** The sharer can hand over control. */
  available: boolean;
  /** Identity of whoever controls that computer, the local participant included. */
  controller: string | null;
  /** The local participant is in control; input is sent unless `paused`. */
  controlling: boolean;
  paused: boolean;
  connecting?: boolean;
  request: 'pending' | 'denied' | null;
  notice: ViewerNotice | null;
};

export interface ViewerSessionDeps {
  publish(to: string, message: RemoteControlMessage, reliable: boolean): void | Promise<void>;
  requirePlayer?: boolean;
  now(): number;
  localIdentity(): string;
}

const REQUEST_TIMEOUT_MS = 60_000;
const DENIED_VISIBLE_MS = 4000;
const NOTICE_VISIBLE_MS = 6000;

type HostEntry = {
  view: ViewerHostView;
  /** Session the numbering below belongs to; kept across a connection blip. */
  sid: string | null;
  /** Session the local participant gave up; a state sent before that still names them. */
  releasedSid: string | null;
  seq: number;
  buttons: Set<string>;
  startedAt: number;
  lastStateAt: number;
  lastPingAt: number;
  requestAt: number;
  noticeAt: number;
};

const UNKNOWN: ViewerHostView = {
  available: false,
  controller: null,
  controlling: false,
  paused: false,
  request: null,
  notice: null,
};

export type ViewerSnapshot = Readonly<Record<string, ViewerHostView>>;

export class RemoteControlViewerSession {
  private readonly players = new Set<string>();

  setPlayerAvailable(host: string, available: boolean): void {
    if (available) this.players.add(host);
    else this.players.delete(host);
  }

  private readonly hosts = new Map<string, HostEntry>();
  private readonly clipboardListeners = new Set<(host: string, text: string) => void>();
  private readonly listeners = new Set<() => void>();
  private snapshot: ViewerSnapshot = {};

  constructor(private readonly deps: ViewerSessionDeps) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ViewerSnapshot => this.snapshot;

  private commit(): void {
    const next: Record<string, ViewerHostView> = {};
    for (const [identity, entry] of this.hosts) next[identity] = entry.view;
    this.snapshot = next;
    for (const listener of this.listeners) listener();
  }

  private patch(entry: HostEntry, view: Partial<ViewerHostView>): void {
    entry.view = { ...entry.view, ...view };
  }

  /** `sender` is the LiveKit identity of the participant the packet came from. */
  handleMessage(sender: string, message: RemoteControlMessage): void {
    if (message.type === 'state') {
      this.handleState(sender, message);
    } else if (message.type === 'deny') {
      const entry = this.hosts.get(sender);
      if (entry?.view.request !== 'pending') return;
      entry.requestAt = this.deps.now();
      this.patch(entry, { request: 'denied' });
      this.commit();
    }
  }

  private handleState(
    sender: string,
    message: Extract<RemoteControlMessage, { type: 'state' }>,
  ): void {
    const now = this.deps.now();
    let entry = this.hosts.get(sender);
    if (!entry) {
      entry = {
        view: UNKNOWN,
        sid: null,
        releasedSid: null,
        seq: 0,
        buttons: new Set(),
        startedAt: now,
        lastStateAt: now,
        lastPingAt: 0,
        requestAt: 0,
        noticeAt: 0,
      };
      this.hosts.set(sender, entry);
    }
    entry.lastStateAt = now;

    const named = message.available && message.controller === this.deps.localIdentity();
    if (!named) entry.releasedSid = null;
    const controlling = named && message.sid !== null && message.sid !== entry.releasedSid;
    const previousSid = entry.sid;

    if (controlling && entry.sid !== message.sid) {
      entry.sid = message.sid;
      entry.seq = 0;
      entry.buttons.clear();
      entry.startedAt = now;
    }
    if (!named) entry.sid = null;

    let { notice, request } = entry.view;
    if (controlling) {
      notice = null;
    } else if (entry.view.controlling) {
      notice = message.available ? 'revoked' : 'ended';
      entry.noticeAt = now;
    }
    // Someone got control, or there is nothing to ask for any more.
    if (!message.available || message.controller !== null) request = null;

    entry.view = {
      available: message.available,
      controller: controlling || !named ? message.controller : null,
      controlling,
      paused: controlling && message.paused,
      connecting: controlling && message.connecting === true,
      request,
      notice,
    };

    if (!controlling || message.paused || message.connecting) entry.buttons.clear();

    // The sharer injects nothing until the controller answers the grant.
    // A new session id is a new grant, even if the previous one was never closed
    // on this side: otherwise the handshake ping is skipped and control never starts.
    const becameController = controlling && !this.snapshot[sender]?.controlling;
    const sessionReplaced = controlling && previousSid !== entry.sid && entry.sid !== null;
    if (becameController || sessionReplaced) this.ping(sender, entry);
    this.commit();
  }

  private ping(host: string, entry: HostEntry): void {
    if (!entry.sid || (this.deps.requirePlayer && !this.players.has(host))) return;
    entry.lastPingAt = this.deps.now();
    this.deps.publish(
      host,
      { type: 'ping', sid: entry.sid, holding: entry.buttons.size > 0 },
      true,
    );
  }

  participantLeft(identity: string): void {
    if (this.hosts.delete(identity)) this.commit();
  }

  request(host: string): void {
    const entry = this.hosts.get(host);
    if (!entry || !entry.view.available || entry.view.controller) return;
    if (entry.view.request === 'pending') return;
    entry.requestAt = this.deps.now();
    this.patch(entry, { request: 'pending', notice: null });
    this.deps.publish(host, { type: 'request' }, true);
    this.commit();
  }

  /** Gives control back; input stops before the sharer answers. */
  release(host: string): void {
    const entry = this.hosts.get(host);
    if (!entry || !entry.sid || !entry.view.controlling) return;
    this.deps.publish(host, { type: 'release', sid: entry.sid }, true);
    entry.releasedSid = entry.sid;
    this.patch(entry, { controlling: false, paused: false, controller: null, notice: null });
    this.commit();
  }

  transportFailed(host: string, sid: string): void {
    const entry = this.hosts.get(host);
    if (!entry || entry.sid !== sid || !entry.view.controlling) return;
    this.release(host);
    entry.noticeAt = this.deps.now();
    this.patch(entry, { notice: 'lost' });
    this.commit();
  }

  /** @returns `false` when the local participant is not allowed to send input right now. */
  sendInput(host: string, input: RemoteInput): boolean {
    const entry = this.hosts.get(host);
    if (
      !entry ||
      !entry.sid ||
      !entry.view.controlling ||
      entry.view.paused ||
      entry.view.connecting
    )
      return false;
    if (input.type === 'button') {
      if (input.down) entry.buttons.add(input.button);
      else entry.buttons.delete(input.button);
    }
    entry.seq += 1;
    this.deps.publish(
      host,
      {
        type: 'input',
        sid: entry.sid,
        seq: entry.seq,
        at: Math.max(0, Math.round(this.deps.now() - entry.startedAt)),
        input,
      },
      !isLossyInput(input),
    );
    return true;
  }

  subscribeClipboard(listener: (host: string, text: string) => void): () => void {
    this.clipboardListeners.add(listener);
    return () => {
      this.clipboardListeners.delete(listener);
    };
  }

  /** Text copied on `host` during the session this participant controls. */
  deliverClipboard(host: string, text: string): void {
    for (const listener of this.clipboardListeners) listener(host, text);
  }

  /** The local participant may receive text copied on that computer. */
  acceptsClipboard(host: string, sid: string): boolean {
    const entry = this.hosts.get(host);
    return Boolean(
      entry &&
      entry.sid === sid &&
      entry.view.controlling &&
      !entry.view.paused &&
      !entry.view.connecting,
    );
  }

  /**
   * Puts text on the sharer's clipboard before a paste shortcut.
   * Resolves once the message has been handed to the connection, so the shortcut can follow it.
   */
  sendClipboard(host: string, text: string): Promise<boolean> {
    const entry = this.hosts.get(host);
    if (!entry?.sid || !entry.view.controlling || entry.view.paused || entry.view.connecting)
      return Promise.resolve(false);
    return Promise.resolve(
      this.deps.publish(
        host,
        { type: 'clipboard', sid: entry.sid, text: text.slice(0, MAX_CLIPBOARD_CHARS) },
        true,
      ),
    ).then(() => true);
  }

  /** The connection of this participant dropped: stop sending until the sharer is heard again. */
  connectionInterrupted(): void {
    let changed = false;
    const now = this.deps.now();
    for (const entry of this.hosts.values()) {
      if (!entry.view.controlling) continue;
      entry.noticeAt = now;
      this.patch(entry, { controlling: false, paused: false, notice: 'lost' });
      changed = true;
    }
    if (changed) this.commit();
  }

  /** Once a second: keep-alive, a silent sharer, and notices that have been shown long enough. */
  tick(): void {
    const now = this.deps.now();
    let changed = false;
    for (const [identity, entry] of this.hosts) {
      const { view } = entry;
      if (view.controlling && now - entry.lastPingAt >= PING_INTERVAL_MS)
        this.ping(identity, entry);

      if (view.available && now - entry.lastStateAt >= HOST_LOST_MS) {
        if (view.controlling) entry.noticeAt = now;
        this.patch(entry, {
          available: false,
          controlling: false,
          paused: false,
          controller: null,
          request: null,
          notice: view.controlling ? 'lost' : view.notice,
        });
        changed = true;
      }

      const requestAge = now - entry.requestAt;
      if (
        (entry.view.request === 'pending' && requestAge >= REQUEST_TIMEOUT_MS) ||
        (entry.view.request === 'denied' && requestAge >= DENIED_VISIBLE_MS)
      ) {
        this.patch(entry, { request: null });
        changed = true;
      }

      if (entry.view.notice && now - entry.noticeAt >= NOTICE_VISIBLE_MS) {
        this.patch(entry, { notice: null });
        changed = true;
      }
    }
    if (changed) this.commit();
  }

  /** Out of the call: nothing is known about any sharer any more. */
  reset(): void {
    if (this.hosts.size === 0) return;
    this.hosts.clear();
    this.commit();
  }
}
