export const INITIAL_UPDATE_CHECK_DELAY = 15_000;
export const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;
export const RESUME_UPDATE_CHECK_THRESHOLD = 15 * 60 * 1000;

export interface UpdateSchedulerOptions {
  check: () => Promise<unknown>;
  /** Wall-clock time of the latest check attempt, including a manual one. */
  getLastAttemptAt: () => number;
  now?: () => number;
  setTimer?: (callback: () => void, delayMs: number) => unknown;
  clearTimer?: (timer: unknown) => void;
  subscribeResume?: (listener: () => void) => () => void;
  subscribeQuit?: (listener: () => void) => () => void;
  logError?: (error: unknown) => void;
  initialDelayMs?: number;
  intervalMs?: number;
  resumeThresholdMs?: number;
}

/**
 * Resume is allowed when the machine slept through the hourly timer.
 * The threshold is measured from the last attempt, so a recent failure is not
 * retried immediately. `lastAttemptAt === 0` means no attempt yet.
 */
export function shouldRunResumeCheck(
  lastAttemptAt: number,
  now: number,
  threshold = RESUME_UPDATE_CHECK_THRESHOLD,
): boolean {
  if (lastAttemptAt <= 0) return true;
  return now - lastAttemptAt >= threshold;
}

function defaultSetTimer(callback: () => void, delayMs: number): unknown {
  const timer = setTimeout(callback, delayMs);
  timer.unref?.();
  return timer;
}

function defaultClearTimer(timer: unknown): void {
  clearTimeout(timer as ReturnType<typeof setTimeout>);
}

/**
 * One chained timeout for the packaged app.
 * `setInterval` is not used: a sleep can deliver several ticks at once, and
 * the in-flight guard drops every tick except the one already running.
 */
export function startUpdateScheduler(options: UpdateSchedulerOptions): { stop: () => void } {
  const now = options.now ?? Date.now;
  const setTimer = options.setTimer ?? defaultSetTimer;
  const clearTimer = options.clearTimer ?? defaultClearTimer;
  const logError =
    options.logError ??
    ((error: unknown) => {
      console.error('[xi.electron] updater schedule', error);
    });
  const initialDelayMs = options.initialDelayMs ?? INITIAL_UPDATE_CHECK_DELAY;
  const intervalMs = options.intervalMs ?? UPDATE_CHECK_INTERVAL;
  const resumeThresholdMs = options.resumeThresholdMs ?? RESUME_UPDATE_CHECK_THRESHOLD;

  let stopped = false;
  let running = false;
  let armed: unknown = null;

  function clearArmed(): void {
    if (armed == null) return;
    clearTimer(armed);
    armed = null;
  }

  async function runCheck(): Promise<void> {
    if (stopped || running) return;
    running = true;
    try {
      await options.check();
    } catch (error) {
      try {
        logError(error);
      } catch (logFailure) {
        console.error('[xi.electron] updater schedule', error, logFailure);
      }
    } finally {
      running = false;
    }
  }

  function arm(delayMs: number): void {
    clearArmed();
    armed = setTimer(() => {
      armed = null;
      if (stopped) return;
      arm(intervalMs);
      void runCheck();
    }, delayMs);
  }

  function onResume(): void {
    try {
      if (stopped) return;
      if (!shouldRunResumeCheck(options.getLastAttemptAt(), now(), resumeThresholdMs)) return;
      // A suspended startup or hourly timer can fire in the same wake.
      // Push the next one out so this wake does not produce a second request.
      arm(intervalMs);
      void runCheck();
    } catch (error) {
      try {
        logError(error);
      } catch (logFailure) {
        console.error('[xi.electron] updater schedule', error, logFailure);
      }
    }
  }

  let unsubscribeResume = (): void => {};
  let unsubscribeQuit = (): void => {};

  function stop(): void {
    if (stopped) return;
    stopped = true;
    clearArmed();
    unsubscribeResume();
    unsubscribeQuit();
  }

  unsubscribeResume = options.subscribeResume?.(onResume) ?? (() => {});
  unsubscribeQuit = options.subscribeQuit?.(() => stop()) ?? (() => {});

  arm(initialDelayMs);
  return { stop };
}
