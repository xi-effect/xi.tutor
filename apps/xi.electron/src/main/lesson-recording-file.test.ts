import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { finishLessonRecordingFile } from './lesson-recording-file.ts';

test('finish checks that the file was closed and contains every byte', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sovlium-recording-'));
  const path = join(directory, 'lesson.webm');
  try {
    const stream = fs.createWriteStream(path);
    stream.write('video');
    assert.equal((await finishLessonRecordingFile(stream, path, 5))?.size, 5n);
    assert.ok(stream.closed);
    assert.equal(await finishLessonRecordingFile(stream, path, 6), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('finish does not report success when the OS fails to close the file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sovlium-recording-'));
  const path = join(directory, 'lesson.webm');
  try {
    const stream = fs.createWriteStream(path, {
      fs: {
        open: fs.open,
        write: fs.write,
        close(fd, callback) {
          fs.close(fd, () => callback(new Error('simulated close failure')));
        },
      },
    });
    stream.write('video');
    assert.equal(await finishLessonRecordingFile(stream, path, 5), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('finish does not report an empty file as saved', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sovlium-recording-'));
  const path = join(directory, 'lesson.webm');
  try {
    assert.equal(await finishLessonRecordingFile(fs.createWriteStream(path), path, 0), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
