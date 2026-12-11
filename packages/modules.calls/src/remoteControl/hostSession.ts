/**
 * Sharer side of remote control as a plain state machine.
 *
 * It owns the only decision that matters for safety — whose input reaches this
 * computer — and makes it synchronously: taking control back flips the state
 * and stops injection in the same call, before any message is sent or any
 * React render happens. LiveKit, the Electron shell and the clock come in as
 * dependencies, so every path is covered by tests without a room or a mouse.
 */

import type { RemoteInput } from 'common.platform';
import { clipboardAction } from './keymap';
import {
  CONNECT_TIMEOUT_MS,
  CONTROLLER_LOST_MS,
  CONTROLLER_QUIET_MS,
  MAX_CLIPBOARD_CHARS,
  MAX_INPUT_LAG_MS,
  STATE_INTERVAL_MS,
  isLossyInput,
  type RemoteControlMessage,
} from './protocol';

/** `connecting` — granted, waiting for the controller to confirm. */
export type HostPhase = 'idle' | 'connecting' | 'active' | 'paused';

export type HostEndReason =
  /** The sharer took control back. */
  | 'revoked'
  /** The sharer took control back with the system-wide shortcut. */
  | 'shortcut'
  /** The controller handed it back. */
  | 'released'
  /** The controller left the call. */
  | 'left'
  /** The screen share stopped or can no longer be driven. */
  | 'unavailable'
  /** The grant was never confirmed. */
  | 'no-response'
  /** The controller went silent. */
  | 'timeout'
  /** This computer left the call. */
  | 'disconnected'
  /** The shell refused or stopped input injection. */
  | 'system'
  /** Control was handed to someone else. */
  | 'replaced';

export type HostSnapshot = {
  /** A whole screen is shared and this computer can be driven. */
  available: boolean;
  phase: HostPhase;
  /** Identity of the participant in control. */
  controller: string | null;
  /** The controller has not been heard for a while; held buttons were lifted. */
  quiet: boolean;
  /** Identity of the participant asking for control. */
  pending: string | null;
  /** How the last session ended; a new object for every ending. */
  ended: { controller: string; reason: HostEndReason } | null;
};

export interface HostSessionDeps {
  /** Reliable message to everyone, or only to `to`. */
  publish(message: RemoteControlMessage, to?: string[]): void;
  /** An omitted argument starts injection. A boolean renews an existing lease and reports a confirmed hold; `false` when the shell refuses. */
  activate(heldOnRenew?: boolean): Promise<boolean>;
  /** Stops input injection at once. */
  deactivate(): void;
  inject(input: RemoteInput): void;
  /** Lifts held buttons and modifiers without ending control. */
  releaseInput(): void;
  /** Text on this computer. Absent in tests that do not touch the clipboard. */
  readClipboard?(): Promise<string>;
  writeClipboard?(text: string): Promise<void>;
  isPresent(identity: string): boolean;
  now(): number;
  createSessionId(): string;
}

const INITIAL: HostSnapshot = {
  available: false,
  phase: 'idle',
  controller: null,
  quiet: false,
  pending: null,
  ended: null,
};

export class RemoteControlHostSession {
  private snapshot = INITIAL;
  private readonly listeners = new Set<() => void>();

  private sid: string | null = null;
  /** Writes started by the controller; a following paste waits for the latest one. */
  private clipboardWrite: Promise<void> = Promise.resolve();
  private clipboardRead = 0;
  /** The shell confirmed that input is being injected. */
  private injecting = false;
  private starting = false;
  /** Bumped whenever injection is stopped, so a late answer of the shell is ignored. */
  private activation = 0;
  private connectDeadline = 0;
  private lastHeardAt = 0;
  private lastStateAt = 0;
  private readonly buttons = new Set<string>();
  private lastButtonAt = 0;
  private lastReliableSeq = 0;
  private lastLossySeq = 0;
  /** Smallest gap between the controller's clock and ours seen in this session. */
  private minLag: number | null = null;

  constructor(private readonly deps: HostSessionDeps) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): HostSnapshot => this.snapshot;

  private commit(patch: Partial<HostSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }

  private announce(to?: string[]): void {
    const { available, controller, phase } = this.snapshot;
    if (!to) this.lastStateAt = this.deps.now();
    this.deps.publish(
      {
        type: 'state',
        available,
        sid: this.sid,
        controller,
        paused: phase === 'paused',
        ...(phase === 'connecting' || this.snapshot.quiet ? { connecting: true } : {}),
      },
      to,
    );
  }

  /** Stops injection and forgets the session. The caller commits and announces. */
  private finish(reason: HostEndReason): Partial<HostSnapshot> {
    const { phase, controller } = this.snapshot;
    if (phase === 'idle' || !controller) return {};
    this.buttons.clear();
    this.sid = null;
    this.injecting = false;
    this.starting = false;
    this.activation += 1;
    this.clipboardRead += 1;
    this.clipboardWrite = Promise.resolve();
    this.deps.deactivate();
    return { phase: 'idle', controller: null, quiet: false, ended: { controller, reason } };
  }

  private end(reason: HostEndReason): void {
    if (this.snapshot.phase === 'idle') return;
    this.commit(this.finish(reason));
    this.announce();
  }

  private startInjection(): void {
    this.starting = true;
    const token = (this.activation += 1);
    const refused = () => {
      if (token === this.activation) this.end('system');
    };
    this.deps.activate().then((active) => {
      if (token !== this.activation) return;
      this.starting = false;
      if (!active) return refused();
      this.injecting = true;
      this.commit({ phase: 'active' });
      this.announce();
    }, refused);
  }

  private renewInjection(): void {
    const token = this.activation;
    const refused = () => {
      if (token === this.activation) this.end('system');
    };
    this.deps
      .activate(this.buttons.size > 0 && this.deps.now() - this.lastButtonAt < CONTROLLER_QUIET_MS)
      .then((active) => {
        if (!active) refused();
      }, refused);
  }

  /** The screen share started, stopped, or the shell changed its mind about the display. */
  setAvailable(available: boolean): void {
    if (available === this.snapshot.available) return;
    if (available) {
      this.commit({ available });
    } else {
      const { pending } = this.snapshot;
      if (pending) this.deps.publish({ type: 'deny' }, [pending]);
      this.commit({ ...this.finish('unavailable'), available, pending: null });
    }
    this.announce();
  }

  /**
   * Hands control to `identity`. Whoever had it loses it in the same step.
   * A second grant to the person already driving (or paused) does nothing.
   * A grant that is still waiting to be confirmed starts over: the previous
   * handshake may have been missed, and repeating it has to be possible.
   * @returns whether a session was started.
   */
  grant(identity: string): boolean {
    const { available, phase, controller, pending } = this.snapshot;
    if (!available || !identity || !this.deps.isPresent(identity)) return false;
    if ((phase === 'active' || phase === 'paused') && controller === identity) return false;
    const ended = this.finish('replaced');
    if (pending && pending !== identity) this.deps.publish({ type: 'deny' }, [pending]);

    const now = this.deps.now();
    this.sid = this.deps.createSessionId();
    this.connectDeadline = now + CONNECT_TIMEOUT_MS;
    this.lastHeardAt = now;
    this.lastReliableSeq = 0;
    this.lastLossySeq = 0;
    this.minLag = null;
    this.commit({
      ...ended,
      ended: ended.ended ?? null,
      phase: 'connecting',
      controller: identity,
      quiet: false,
      pending: null,
    });
    this.announce();
    return true;
  }

  /** Takes control back. Input stops before this returns. */
  revoke(reason: 'revoked' | 'shortcut' = 'revoked'): void {
    this.end(reason);
  }

  pause(): void {
    if (this.snapshot.phase !== 'active' && !this.starting) return;
    this.injecting = false;
    this.starting = false;
    this.activation += 1;
    this.deps.deactivate();
    this.buttons.clear();
    this.commit({ phase: 'paused' });
    this.announce();
  }

  resume(): void {
    if (this.snapshot.phase !== 'paused') return;
    this.connectDeadline = this.deps.now() + CONNECT_TIMEOUT_MS;
    this.commit({ phase: 'connecting' });
    this.startInjection();
    this.announce();
  }

  deny(): void {
    const { pending } = this.snapshot;
    if (!pending) return;
    this.deps.publish({ type: 'deny' }, [pending]);
    this.commit({ pending: null });
  }

  /** `sender` is the LiveKit identity of the participant the packet came from. */
  handleMessage(sender: string, message: RemoteControlMessage): void {
    const { available, phase, controller, pending } = this.snapshot;
    switch (message.type) {
      case 'request':
        if (!available) {
          this.announce([sender]);
        } else if (sender === controller || sender === pending) {
          // already answered or already waiting
        } else if (phase !== 'idle' || pending) {
          // Nobody is offered control while someone holds it: the controller could accept for them.
          this.deps.publish({ type: 'deny' }, [sender]);
        } else {
          this.commit({ pending: sender });
        }
        return;
      case 'release':
        if (sender === controller && message.sid === this.sid) this.end('released');
        return;
      case 'clipboard':
        if (
          sender !== controller ||
          message.sid !== this.sid ||
          !this.deps.writeClipboard ||
          this.snapshot.phase !== 'active' ||
          !this.injecting
        ) {
          return;
        }
        this.clipboardWrite = this.deps
          .writeClipboard(message.text.slice(0, MAX_CLIPBOARD_CHARS))
          .catch((err) => {
            console.warn('[modules.calls] remote control clipboard write failed', err);
          });
        return;
      case 'ping':
      case 'input':
        if (sender !== controller || message.sid !== this.sid) return;
        this.heard();
        if (message.type === 'input') this.apply(message);
        else if (this.buttons.size && message.holding !== undefined) {
          if (message.holding) this.lastButtonAt = this.deps.now();
          else this.releaseInput();
        }
        return;
      default:
      // `state` and `deny` are for viewers
    }
  }

  private releaseInput(): void {
    this.buttons.clear();
    this.deps.releaseInput();
  }

  private heard(): void {
    this.lastHeardAt = this.deps.now();
    const { phase, quiet } = this.snapshot;
    if (phase === 'connecting' && !this.starting) {
      this.startInjection();
    } else if (quiet) {
      this.commit({ quiet: false });
      this.announce();
    }
  }

  private apply(message: Extract<RemoteControlMessage, { type: 'input' }>): void {
    if (this.snapshot.phase !== 'active' || !this.injecting) return;

    const lossy = isLossyInput(message.input);
    if (lossy) {
      // A move that was overtaken by a click or by a newer move would drag the pointer back.
      if (message.seq <= Math.max(this.lastReliableSeq, this.lastLossySeq)) return;
      this.lastLossySeq = message.seq;
    } else {
      if (message.seq <= this.lastReliableSeq) return;
      this.lastReliableSeq = message.seq;
    }

    // The clocks of two computers differ by an unknown amount, but not by a changing one:
    // input that is late against the rest of the session waited out a network stall.
    const lag = this.deps.now() - message.at;
    if (this.minLag === null || lag < this.minLag) this.minLag = lag;
    if (lag - this.minLag > MAX_INPUT_LAG_MS) {
      // Not applied — but a late release must still lift what an earlier press holds.
      if (!lossy) this.releaseInput();
      return;
    }

    if (message.input.type === 'button') {
      this.lastButtonAt = this.deps.now();
      if (message.input.down) this.buttons.add(message.input.button);
      else this.buttons.delete(message.input.button);
    } else if (this.buttons.size) this.lastButtonAt = this.deps.now();

    const action = clipboardAction(message.input);
    if (action === 'paste') {
      const write = this.clipboardWrite;
      void write.then(() => {
        if (this.sid !== message.sid || !this.injecting) return;
        this.deps.inject(message.input);
      });
      return;
    }

    this.deps.inject(message.input);
    if (action === 'copy' || action === 'cut') this.captureClipboard(message.sid);
  }

  /** The copy lands in the OS clipboard a moment after the shortcut is injected. */
  private captureClipboard(sid: string): void {
    const read = this.deps.readClipboard;
    if (!read) return;
    const token = (this.clipboardRead += 1);
    setTimeout(() => {
      if (token !== this.clipboardRead || this.sid !== sid || !this.snapshot.controller) return;
      void read()
        .then((text) => {
          if (token !== this.clipboardRead || this.sid !== sid || !this.snapshot.controller) return;
          this.deps.publish({ type: 'clipboard', sid, text: text.slice(0, MAX_CLIPBOARD_CHARS) }, [
            this.snapshot.controller,
          ]);
        })
        .catch((err) => {
          console.warn('[modules.calls] remote control clipboard read failed', err);
        });
    }, 150);
  }

  participantJoined(identity: string): void {
    if (this.snapshot.available) this.announce([identity]);
  }

  participantLeft(identity: string): void {
    const { controller, pending } = this.snapshot;
    if (identity === controller) this.end('left');
    if (identity === pending) this.commit({ pending: null });
  }

  /** The connection of this computer is being re-established: nothing must stay pressed. */
  connectionInterrupted(): void {
    if (this.snapshot.phase !== 'idle') this.releaseInput();
  }

  /** This computer is out of the call. */
  disconnected(): void {
    this.commit({ ...this.finish('disconnected'), available: false, pending: null });
  }

  /** The shell stopped injection on its own. */
  nativeStopped(byShortcut: boolean): void {
    this.end(byShortcut ? 'shortcut' : 'system');
  }

  /** Once a second: timeouts, the injection lease and the periodic state. */
  tick(): void {
    const now = this.deps.now();
    const { phase, quiet, available } = this.snapshot;

    if (phase === 'connecting' && now >= this.connectDeadline) {
      this.end('no-response');
    } else if (phase === 'active' || phase === 'paused') {
      const silence = now - this.lastHeardAt;
      if (silence >= CONTROLLER_LOST_MS) {
        this.end('timeout');
      } else {
        if (silence >= CONTROLLER_QUIET_MS && !quiet) {
          this.releaseInput();
          this.commit({ quiet: true });
        }
        // Older controllers do not include held-button state in heartbeats.
        if (this.buttons.size && now - this.lastButtonAt > 4000) this.releaseInput();
        if (phase === 'active' && this.injecting) this.renewInjection();
      }
    }

    if (available && now - this.lastStateAt >= STATE_INTERVAL_MS) this.announce();
  }

  /** The call UI is going away: stop input and tell the room. */
  shutdown(): void {
    const wasAvailable = this.snapshot.available;
    this.commit({ ...this.finish('disconnected'), available: false, pending: null });
    if (wasAvailable) this.announce();
  }
}
