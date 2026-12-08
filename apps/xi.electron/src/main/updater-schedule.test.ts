import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  INITIAL_UPDATE_CHECK_DELAY,
  RESUME_UPDATE_CHECK_THRESHOLD,
  UPDATE_CHECK_INTERVAL,
  shouldRunResumeCheck,
  startUpdateScheduler,
} from './updater-schedule.ts';

interface FakeTimer {
  at: number;
  fn: () => void;
}

async function settle(): Promise<void> {
  for (let step = 0; step < 5; step += 1) await Promise.resolve();
}

function harness() {
  let now = 0;
  let lastAttemptAt = 0;
  let calls = 0;
  let failures = 0;
  const tasks: FakeTimer[] = [];
  let resumeListener: (() => void) | null = null;
  let quitListener: (() => void) | null = null;
  let releaseCheck: (() => void) | null = null;

  const scheduler = startUpdateScheduler({
    now: () => now,
    getLastAttemptAt: () => lastAttemptAt,
    initialDelayMs: INITIAL_UPDATE_CHECK_DELAY,
    intervalMs: UPDATE_CHECK_INTERVAL,
    resumeThresholdMs: RESUME_UPDATE_CHECK_THRESHOLD,
    setTimer: (fn, delayMs) => {
      const timer = { at: now + delayMs, fn };
      tasks.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      const index = tasks.indexOf(timer as FakeTimer);
      if (index >= 0) tasks.splice(index, 1);
    },
    subscribeResume: (listener) => {
      resumeListener = listener;
      return () => {
        resumeListener = null;
      };
    },
    subscribeQuit: (listener) => {
      quitListener = listener;
      return () => {
        quitListener = null;
      };
    },
    logError: () => {
      failures += 1;
    },
    check: () =>
      new Promise<void>((resolve, reject) => {
        calls += 1;
        lastAttemptAt = now;
        releaseCheck = () => {
          releaseCheck = null;
          if (calls === 1 && rejectNext) reject(new Error('offline'));
          else resolve();
        };
        if (!hold) releaseCheck();
      }),
  });

  let hold = false;
  let rejectNext = false;

  function advance(ms: number): void {
    now += ms;
    for (;;) {
      const next = tasks
        .filter((task) => task.at <= now)
        .sort((left, right) => left.at - right.at)[0];
      if (!next) return;
      const index = tasks.indexOf(next);
      tasks.splice(index, 1);
      next.fn();
    }
  }

  return {
    scheduler,
    advance,
    resume: () => resumeListener?.(),
    quit: () => quitListener?.(),
    calls: () => calls,
    failures: () => failures,
    lastAttemptAt: () => lastAttemptAt,
    hasResume: () => resumeListener != null,
    hasQuit: () => quitListener != null,
    holdNext: () => {
      hold = true;
    },
    failNext: () => {
      rejectNext = true;
    },
    release: () => {
      hold = false;
      rejectNext = false;
      releaseCheck?.();
    },
  };
}

describe('update scheduler', () => {
  it('uses the packaged check cadence', () => {
    assert.equal(INITIAL_UPDATE_CHECK_DELAY, 15_000);
    assert.equal(UPDATE_CHECK_INTERVAL, 60 * 60 * 1000);
    assert.equal(RESUME_UPDATE_CHECK_THRESHOLD, 15 * 60 * 1000);
    assert.equal(shouldRunResumeCheck(0, 1), true);
    assert.equal(shouldRunResumeCheck(1_000, 1_000 + RESUME_UPDATE_CHECK_THRESHOLD - 1), false);
    assert.equal(shouldRunResumeCheck(1_000, 1_000 + RESUME_UPDATE_CHECK_THRESHOLD), true);
  });

  it('checks 15 seconds after start and again an hour later', async () => {
    const clock = harness();
    clock.advance(INITIAL_UPDATE_CHECK_DELAY - 1);
    assert.equal(clock.calls(), 0);
    clock.advance(1);
    await settle();
    assert.equal(clock.calls(), 1);

    clock.advance(UPDATE_CHECK_INTERVAL - 1);
    await settle();
    assert.equal(clock.calls(), 1);
    clock.advance(1);
    await settle();
    assert.equal(clock.calls(), 2);
    clock.scheduler.stop();
  });

  it('checks after a long sleep and skips a wake that follows a recent attempt', async () => {
    const clock = harness();
    clock.advance(INITIAL_UPDATE_CHECK_DELAY);
    await settle();
    assert.equal(clock.calls(), 1);

    clock.advance(RESUME_UPDATE_CHECK_THRESHOLD - 1);
    clock.resume();
    await settle();
    assert.equal(clock.calls(), 1);

    clock.advance(1);
    clock.resume();
    await settle();
    assert.equal(clock.calls(), 2);
    clock.scheduler.stop();
  });

  it('checks on wake when the app has not checked yet', async () => {
    const clock = harness();
    clock.resume();
    await settle();
    assert.equal(clock.calls(), 1);
    clock.advance(INITIAL_UPDATE_CHECK_DELAY);
    await settle();
    assert.equal(clock.calls(), 1);
    clock.scheduler.stop();
  });

  it('runs one check when a timer and a wake overlap', async () => {
    const clock = harness();
    clock.holdNext();
    clock.advance(INITIAL_UPDATE_CHECK_DELAY);
    assert.equal(clock.calls(), 1);

    clock.advance(UPDATE_CHECK_INTERVAL);
    clock.resume();
    assert.equal(clock.calls(), 1);

    clock.release();
    await settle();
    clock.advance(UPDATE_CHECK_INTERVAL);
    await settle();
    assert.equal(clock.calls(), 2);
    clock.scheduler.stop();
  });

  it('keeps the hourly cadence after a network failure', async () => {
    const clock = harness();
    clock.failNext();
    clock.advance(INITIAL_UPDATE_CHECK_DELAY);
    await settle();
    assert.equal(clock.calls(), 1);
    assert.equal(clock.failures(), 1);

    clock.advance(UPDATE_CHECK_INTERVAL);
    await settle();
    assert.equal(clock.calls(), 2);
    assert.equal(clock.failures(), 1);
    clock.scheduler.stop();
  });

  it('drops timers and the wake subscription when the app quits', async () => {
    const clock = harness();
    assert.equal(clock.hasResume(), true);
    assert.equal(clock.hasQuit(), true);
    clock.quit();
    assert.equal(clock.hasResume(), false);
    assert.equal(clock.hasQuit(), false);

    clock.advance(INITIAL_UPDATE_CHECK_DELAY + UPDATE_CHECK_INTERVAL);
    clock.resume();
    await settle();
    assert.equal(clock.calls(), 0);
    clock.scheduler.stop();
  });
});
