import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { lstat, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import test, { type TestContext } from 'node:test';
import { applyWebmRemuxPlan, planWebmSeekable } from 'common.webm-seek';
import { prepareSavedWebm } from './lesson-recording-webm.ts';

const unindexedWebm = new URL('./fixtures/lesson-unindexed.webm', import.meta.url);

async function fixture(t: TestContext) {
  const temp = await mkdtemp(join(tmpdir(), 'lesson-webm-replacement-'));
  t.after(() => rm(temp, { force: true, recursive: true }));
  const path = join(temp, 'existing lesson.webm');
  const bytes = await readFile(unindexedWebm);
  await writeFile(path, bytes);
  return { temp, path, bytes, original: await lstat(path, { bigint: true }) };
}

test('replaces an existing WebM with the prepared bytes on the real filesystem', async (t) => {
  const { temp, path, bytes, original } = await fixture(t);
  const input = new Blob([bytes], { type: 'video/webm' });
  const plan = await planWebmSeekable(input, 2000);
  assert.ok(plan, 'the fixture must require WebM preparation');
  const expected = Buffer.from(await applyWebmRemuxPlan(input, plan).arrayBuffer());
  assert.notDeepEqual(expected, bytes);

  const result = await prepareSavedWebm(path, 2000, original);
  assert.deepEqual(result, { sizeBytes: expected.byteLength, webmPreparation: 'seekable' });
  assert.deepEqual(await readFile(path), expected);
  assert.deepEqual(await readdir(temp), [basename(path)]);
});

test('a failed rename keeps the selected file intact and removes the staged output', async (t) => {
  const { temp, path, bytes, original } = await fixture(t);
  const rename = t.mock.method(fs, 'renameSync', () => {
    throw Object.assign(new Error('Simulated replacement refusal'), { code: 'EPERM' });
  });
  syncBuiltinESMExports();
  try {
    const result = await prepareSavedWebm(path, 2000, original);
    assert.equal(rename.mock.callCount(), 1, 'preparation must reach the replacement step');
    assert.deepEqual(result, { sizeBytes: bytes.byteLength, webmPreparation: 'original' });
    assert.deepEqual(await readFile(path), bytes);
    assert.deepEqual(await readdir(temp), [basename(path)]);
  } finally {
    rename.mock.restore();
    syncBuiltinESMExports();
  }
});

test(
  'Windows refuses to replace a file held open without delete sharing and keeps the original',
  { skip: process.platform !== 'win32', timeout: 20_000 },
  async (t) => {
    const { temp, path, bytes, original } = await fixture(t);
    // Node's own file handles allow delete sharing. Obtain a real Win32 sharing lock
    // through the .NET runtime bundled with Windows PowerShell.
    const child = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        [
          '$ErrorActionPreference = "Stop";',
          '$file = [System.IO.File]::Open($env:SOVLIUM_WEBM_TEST_FILE,',
          '[System.IO.FileMode]::Open, [System.IO.FileAccess]::Read,',
          '[System.IO.FileShare]::ReadWrite);',
          'try { [Console]::WriteLine("ready"); [Console]::ReadLine() | Out-Null }',
          'finally { $file.Dispose() }',
        ].join(' '),
      ],
      { env: { ...process.env, SOVLIUM_WEBM_TEST_FILE: path }, windowsHide: true },
    );
    let stderr = '';
    child.stderr.setEncoding('utf8').on('data', (chunk) => {
      stderr += chunk;
    });
    let launchError: Error | undefined;
    child.on('error', (error) => {
      launchError = error;
    });
    const closed = new Promise<number | null>((resolve) => child.once('close', resolve));
    const lines = createInterface({ input: child.stdout });
    try {
      const firstMessage = await Promise.race([
        once(lines, 'line', { signal: AbortSignal.timeout(10_000) }),
        closed.then(() => []),
      ]);
      assert.equal(firstMessage[0], 'ready', launchError?.message || stderr);

      const realRename = fs.renameSync;
      const rename = t.mock.method(fs, 'renameSync', (...args: Parameters<typeof realRename>) =>
        realRename(...args),
      );
      syncBuiltinESMExports();
      try {
        const result = await prepareSavedWebm(path, 2000, original);
        assert.equal(rename.mock.callCount(), 1, 'must hit the real replacement operation');
        assert.deepEqual(result, { sizeBytes: bytes.byteLength, webmPreparation: 'original' });
        assert.deepEqual(await readFile(path), bytes);
        assert.deepEqual(await readdir(temp), [basename(path)]);
      } finally {
        rename.mock.restore();
        syncBuiltinESMExports();
      }
    } finally {
      lines.close();
      child.kill();
      await closed;
    }

    // Only the sharing lock blocked the replacement; the same file is eligible after release.
    const unlocked = await prepareSavedWebm(path, 2000, await lstat(path, { bigint: true }));
    assert.equal(unlocked.webmPreparation, 'seekable');
  },
);
