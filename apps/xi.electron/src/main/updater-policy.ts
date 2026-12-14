import type { UpdaterState, UpdaterStatus } from '../shared/types.ts';

export type UpdateCheckSource = 'automatic' | 'manual';

export type UpdateCheckStart =
  | { action: 'start' }
  | { action: 'skip' }
  | { action: 'join'; feedback: 'none' | 'checking' | 'error' };

export type UpdateCheckEvent =
  | { kind: 'checking' }
  | { kind: 'available'; version: string | null }
  | { kind: 'not-available' }
  | { kind: 'error' };

export type UpdateCheckUi =
  | { kind: 'ignore' }
  | { kind: 'checking' }
  | { kind: 'available'; version: string }
  | { kind: 'not-available' }
  | { kind: 'error' };

/**
 * One in-flight check for every caller.
 * Download and a finished download are left untouched.
 * A manual request joins the current check instead of starting another.
 */
export function createUpdateCheckGate(now: () => number = Date.now) {
  let inFlight = false;
  let interactive = false;
  let failed = false;
  let settled = false;
  let lastAttemptAt = 0;
  let lastSuccessAt = 0;

  return {
    begin(source: UpdateCheckSource, status: UpdaterStatus): UpdateCheckStart {
      if (status === 'downloading' || status === 'downloaded') return { action: 'skip' };
      if (inFlight) {
        if (source !== 'manual' || interactive) return { action: 'join', feedback: 'none' };
        interactive = true;
        if (failed) return { action: 'join', feedback: 'error' };
        if (!settled) return { action: 'join', feedback: 'checking' };
        return { action: 'join', feedback: 'none' };
      }

      inFlight = true;
      interactive = source === 'manual';
      failed = false;
      settled = false;
      lastAttemptAt = now();
      return { action: 'start' };
    },

    reportsToUser(): boolean {
      return interactive;
    },

    /** A check failure. Ignored once the check already settled or left the flight. */
    fail(): boolean {
      if (!inFlight || settled) return false;
      failed = true;
      settled = true;
      return true;
    },

    noteSettled(): void {
      if (!inFlight || failed) return;
      settled = true;
    },

    finish(): void {
      if (!inFlight) return;
      if (!failed) lastSuccessAt = now();
      inFlight = false;
      interactive = false;
      failed = false;
      settled = false;
    },

    lastAttemptAt(): number {
      return lastAttemptAt;
    },

    lastSuccessAt(): number {
      return lastSuccessAt;
    },
  };
}

/**
 * What a check event may change on screen.
 * The same available version produces no new snapshot, so a later poll does not
 * raise the banner again. Download progress is never overwritten from here.
 */
export function resolveCheckEvent(
  current: Pick<UpdaterState, 'status' | 'version'>,
  interactive: boolean,
  event: UpdateCheckEvent,
): UpdateCheckUi {
  if (current.status === 'downloading' || current.status === 'downloaded') {
    return { kind: 'ignore' };
  }

  switch (event.kind) {
    case 'checking':
      return interactive ? { kind: 'checking' } : { kind: 'ignore' };
    case 'available':
      if (!event.version) return interactive ? { kind: 'error' } : { kind: 'ignore' };
      if (current.status === 'available' && current.version === event.version) {
        return { kind: 'ignore' };
      }
      return { kind: 'available', version: event.version };
    case 'not-available':
      return { kind: 'not-available' };
    case 'error':
      return interactive ? { kind: 'error' } : { kind: 'ignore' };
  }
}
