import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createUpdateCheckGate, resolveCheckEvent } from './updater-policy.ts';
import { RESUME_UPDATE_CHECK_THRESHOLD, shouldRunResumeCheck } from './updater-schedule.ts';

describe('update check gate', () => {
  it('records an attempt separately from a successful result', () => {
    let now = 1_000;
    const gate = createUpdateCheckGate(() => now);

    assert.equal(gate.begin('automatic', 'not-available').action, 'start');
    assert.equal(gate.reportsToUser(), false);
    assert.equal(gate.lastAttemptAt(), 1_000);
    now = 1_500;
    assert.equal(gate.fail(), true);
    gate.finish();
    assert.equal(gate.lastAttemptAt(), 1_000);
    assert.equal(gate.lastSuccessAt(), 0);

    now = 3_000;
    assert.equal(gate.begin('manual', 'not-available').action, 'start');
    assert.equal(gate.reportsToUser(), true);
    gate.noteSettled();
    assert.equal(gate.fail(), false);
    gate.finish();
    assert.equal(gate.lastAttemptAt(), 3_000);
    assert.equal(gate.lastSuccessAt(), 3_000);
  });

  it('joins a second caller instead of starting another request', () => {
    let now = 4_000;
    const gate = createUpdateCheckGate(() => now);
    gate.begin('automatic', 'not-available');

    now = 9_000;
    assert.deepEqual(gate.begin('automatic', 'not-available'), {
      action: 'join',
      feedback: 'none',
    });
    assert.equal(gate.reportsToUser(), false);
    assert.deepEqual(gate.begin('manual', 'not-available'), {
      action: 'join',
      feedback: 'checking',
    });
    assert.equal(gate.reportsToUser(), true);
    assert.equal(gate.lastAttemptAt(), 4_000);
    assert.deepEqual(gate.begin('manual', 'not-available'), { action: 'join', feedback: 'none' });
  });

  it('keeps manual feedback when a silent check already failed or finished', () => {
    const failed = createUpdateCheckGate(() => 1);
    failed.begin('automatic', 'not-available');
    failed.fail();
    assert.deepEqual(failed.begin('manual', 'error'), { action: 'join', feedback: 'error' });

    const settled = createUpdateCheckGate(() => 1);
    settled.begin('automatic', 'available');
    settled.noteSettled();
    assert.deepEqual(settled.begin('manual', 'available'), { action: 'join', feedback: 'none' });
  });

  it('does not check or stamp an attempt while a package is downloading or ready', () => {
    const gate = createUpdateCheckGate(() => 50);
    assert.deepEqual(gate.begin('manual', 'downloading'), { action: 'skip' });
    assert.deepEqual(gate.begin('automatic', 'downloaded'), { action: 'skip' });
    assert.equal(gate.lastAttemptAt(), 0);
    assert.equal(gate.fail(), false);
  });

  it('uses the last attempt, including a manual one, for the wake threshold', () => {
    const now = 10_000;
    const gate = createUpdateCheckGate(() => now);
    gate.begin('manual', 'not-available');
    gate.fail();
    gate.finish();

    const attempt = gate.lastAttemptAt();
    assert.equal(shouldRunResumeCheck(attempt, attempt + RESUME_UPDATE_CHECK_THRESHOLD - 1), false);
    assert.equal(shouldRunResumeCheck(attempt, attempt + RESUME_UPDATE_CHECK_THRESHOLD), true);
    assert.equal(gate.lastSuccessAt(), 0);
    assert.equal(shouldRunResumeCheck(0, now), true);
  });
});

describe('update check events', () => {
  it('hides background progress and a repeated version, and still announces a new one', () => {
    assert.deepEqual(
      resolveCheckEvent({ status: 'available', version: '1.2.0' }, false, { kind: 'checking' }),
      {
        kind: 'ignore',
      },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'available', version: '1.2.0' }, false, {
        kind: 'available',
        version: '1.2.0',
      }),
      { kind: 'ignore' },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'available', version: '1.2.0' }, false, {
        kind: 'available',
        version: '1.3.0',
      }),
      { kind: 'available', version: '1.3.0' },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'not-available', version: null }, true, { kind: 'checking' }),
      {
        kind: 'checking',
      },
    );
  });

  it('shows a manual failure and swallows a background one', () => {
    assert.deepEqual(
      resolveCheckEvent({ status: 'checking', version: null }, true, { kind: 'error' }),
      {
        kind: 'error',
      },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'available', version: '1.2.0' }, false, { kind: 'error' }),
      {
        kind: 'ignore',
      },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'checking', version: null }, true, {
        kind: 'available',
        version: null,
      }),
      { kind: 'error' },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'not-available', version: null }, false, {
        kind: 'available',
        version: null,
      }),
      { kind: 'ignore' },
    );
  });

  it('does not let a check event replace an active download', () => {
    assert.deepEqual(
      resolveCheckEvent({ status: 'downloading', version: '1.2.0' }, true, {
        kind: 'available',
        version: '1.3.0',
      }),
      { kind: 'ignore' },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'downloaded', version: '1.2.0' }, true, {
        kind: 'not-available',
      }),
      {
        kind: 'ignore',
      },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'downloading', version: '1.2.0' }, true, { kind: 'checking' }),
      {
        kind: 'ignore',
      },
    );
    assert.deepEqual(
      resolveCheckEvent({ status: 'downloaded', version: '1.2.0' }, true, { kind: 'error' }),
      {
        kind: 'ignore',
      },
    );
  });
});
