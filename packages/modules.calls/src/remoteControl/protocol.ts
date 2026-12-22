import type { RemoteInput } from 'common.platform';

/**
 * Remote-control messages over the LiveKit data channel.
 *
 * The sharer (Electron only) announces `state` to everyone. A grant opens a
 * session with a fresh `sid`; the controller confirms it with `ping` and then
 * streams `input` to the sharer only. Every `input` carries the `sid`, a
 * sequence number and the time since the session started on the controller, so
 * the sharer can drop replays, late pointer moves and input that waited out a
 * network stall. `release` hands control back; a viewer may ask with `request`.
 *
 * The sender of a message is taken from LiveKit, never from the payload.
 */
export const REMOTE_CONTROL_TOPIC = 'sovlium.remote-control.v2';

/** The sharer repeats its state this often; it is also how a late joiner learns it. */
export const STATE_INTERVAL_MS = 2000;
/** The controller proves it is still there this often. */
export const PING_INTERVAL_MS = 1000;
/** A grant nobody confirmed: an outdated client or no connection. */
export const CONNECT_TIMEOUT_MS = 10_000;
/** Silence after which held buttons are lifted on the shared computer. */
export const CONTROLLER_QUIET_MS = 3500;
/** Silence after which control ends. */
export const CONTROLLER_LOST_MS = 12_000;
/** A viewer that stops hearing the sharer stops sending input. */
export const HOST_LOST_MS = 7000;
/** Input that arrives this much later than the rest of the session is not applied. */
export const MAX_INPUT_LAG_MS = 2000;

const MAX_CONTROL_BYTES = 2048;
/** Copied text is the only large message, and only during an active session. */
export const MAX_CLIPBOARD_CHARS = 100_000;
const MAX_CLIPBOARD_BYTES = 128 * 1024;
const MAX_ID_LENGTH = 128;

export type RemoteControlStateMessage = {
  type: 'state';
  /** The sharer shows a whole screen and can hand over control. */
  available: boolean;
  /** Current session; a new one starts with every grant. */
  sid: string | null;
  /** Identity of the participant in control. */
  controller: string | null;
  paused: boolean;
  connecting?: boolean;
};

export type RemoteControlMessage =
  | RemoteControlStateMessage
  | { type: 'request' }
  | { type: 'deny' }
  | { type: 'release'; sid: string }
  | { type: 'ping'; sid: string; holding?: boolean }
  | { type: 'input'; sid: string; seq: number; at: number; input: RemoteInput }
  /** Text copied or about to be pasted. The sender is the LiveKit participant. */
  | { type: 'clipboard'; sid: string; text: string };

const INPUT_TYPES = new Set(['move', 'button', 'wheel', 'text', 'key']);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function encodeRemoteControl(message: RemoteControlMessage): Uint8Array {
  return encoder.encode(JSON.stringify(message));
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Pointer moves and scrolling may be lost; everything else must arrive, in order. */
export function isLossyInput(input: RemoteInput): boolean {
  return input.type === 'move' || input.type === 'wheel';
}

/**
 * Shape check only: the Electron shell validates every field of `input` again
 * before anything reaches the OS.
 */
export function decodeRemoteControl(payload: Uint8Array): RemoteControlMessage | null {
  if (payload.byteLength > MAX_CLIPBOARD_BYTES) return null;
  let value: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(decoder.decode(payload));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    value = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  switch (value.type) {
    case 'state': {
      const sid = value.sid === null ? null : isId(value.sid) ? value.sid : undefined;
      const controller =
        value.controller === null ? null : isId(value.controller) ? value.controller : undefined;
      if (sid === undefined || controller === undefined) return null;
      // A controller without a session (or the reverse) is not a state the sharer can be in.
      if ((sid === null) !== (controller === null)) return null;
      return {
        type: 'state',
        available: value.available === true,
        sid,
        controller,
        paused: value.paused === true,
        ...(value.connecting === true ? { connecting: true } : {}),
      };
    }
    case 'request':
      return { type: 'request' };
    case 'deny':
      return { type: 'deny' };
    case 'release':
      return isId(value.sid) ? { type: 'release', sid: value.sid } : null;
    case 'ping':
      return isId(value.sid)
        ? {
            type: 'ping',
            sid: value.sid,
            ...(typeof value.holding === 'boolean' ? { holding: value.holding } : {}),
          }
        : null;
    case 'clipboard': {
      if (typeof value.text !== 'string' || value.text.length > MAX_CLIPBOARD_CHARS) return null;
      return isId(value.sid) ? { type: 'clipboard', sid: value.sid, text: value.text } : null;
    }
    case 'input': {
      if (payload.byteLength > MAX_CONTROL_BYTES) return null;
      const input = value.input as { type?: unknown } | null;
      if (!isId(value.sid) || !isCount(value.seq) || !isCount(value.at)) return null;
      if (!input || typeof input !== 'object' || typeof input.type !== 'string') return null;
      if (!INPUT_TYPES.has(input.type)) return null;
      return {
        type: 'input',
        sid: value.sid,
        seq: value.seq,
        at: value.at,
        input: input as RemoteInput,
      };
    }
    default:
      return null;
  }
}
