import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, lstat, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { prepareSavedWebm } from './lesson-recording-webm.ts';

async function fixture(t: { after: (fn: () => Promise<void>) => void }) {
  const temp = await mkdtemp(join(tmpdir(), 'lesson-webm-'));
  t.after(() => rm(temp, { force: true, recursive: true }));
  return { temp, path: join(temp, 'saved lesson.webm') };
}

test('invalid WebM remains byte-identical and leaves no staged file', async (t) => {
  const { temp, path } = await fixture(t);
  const bytes = 'unrecognized WebM';
  await writeFile(path, bytes);
  const result = await prepareSavedWebm(path, 5000, await lstat(path, { bigint: true }));
  assert.deepEqual(result, { sizeBytes: bytes.length, webmPreparation: 'original' });
  assert.equal(await readFile(path, 'utf8'), bytes);
  assert.deepEqual(await readdir(temp), ['saved lesson.webm']);
});

test('same-sized external replacement never gets overwritten', async (t) => {
  const { temp, path } = await fixture(t);
  await writeFile(path, 'verified');
  const verified = await lstat(path, { bigint: true });
  const external = join(temp, 'external');
  await writeFile(external, 'external');
  await rename(external, path);
  const result = await prepareSavedWebm(path, 5000, verified);
  assert.deepEqual(result, { sizeBytes: 8, webmPreparation: 'original' });
  assert.equal(await readFile(path, 'utf8'), 'external');
});

const hasFfmpeg =
  spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout?.includes(
    'libvpx-vp9',
  ) && spawnSync('ffprobe', ['-version']).status === 0;
const ffmpegSkip = hasFfmpeg ? false : 'requires FFmpeg with libvpx-vp9 and FFprobe';

function generateLiveWebm(path: string) {
  const result = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=128x72:rate=15',
      '-t',
      '6',
      '-c:v',
      'libvpx-vp9',
      '-threads',
      '1',
      '-g',
      '15',
      '-cluster_time_limit',
      '1000',
      '-f',
      'webm',
      '-live',
      '1',
      path,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
}

test('prepares and seeks a playable initially unindexed WebM', { skip: ffmpegSkip }, async (t) => {
  const { temp, path } = await fixture(t);
  generateLiveWebm(path);
  const result = await prepareSavedWebm(path, 6000, await lstat(path, { bigint: true }));
  assert.equal(result.webmPreparation, 'seekable');
  assert.equal(result.sizeBytes, (await lstat(path)).size);
  assert.deepEqual(await readdir(temp), ['saved lesson.webm']);

  const probe = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path],
    { encoding: 'utf8' },
  );
  assert.equal(probe.status, 0, probe.stderr);
  assert.equal(Number(probe.stdout.trim()), 6);
  const seek = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-ss', '4.4', '-i', path, '-frames:v', '1', '-f', 'framehash', '-'],
    { encoding: 'utf8' },
  );
  assert.equal(seek.status, 0, seek.stderr);
  assert.match(seek.stdout, /^0,/m);
});

test(
  'unwritable staging location retains the verified original bytes',
  { skip: ffmpegSkip || process.platform === 'win32' || process.getuid?.() === 0 },
  async (t) => {
    const { temp, path } = await fixture(t);
    generateLiveWebm(path);
    const original = await readFile(path);
    await chmod(temp, 0o500);
    try {
      const result = await prepareSavedWebm(path, 6000, await lstat(path, { bigint: true }));
      assert.deepEqual(result, { sizeBytes: original.length, webmPreparation: 'original' });
      assert.deepEqual(await readFile(path), original);
    } finally {
      await chmod(temp, 0o700);
    }
    assert.deepEqual(await readdir(temp), ['saved lesson.webm']);
  },
);
