import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import type { BrowserWindow, IpcMainInvokeEvent, WebContents } from 'electron';
import type { ConferenceController } from './conference/controller';

const runtimeKey = 'sovlium-test-lesson-recording-electron';
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('./lesson-recording.ts', import.meta.url))],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  plugins: [
    {
      name: 'stub-electron',
      setup(builder) {
        builder.onResolve({ filter: /^electron$/ }, () => ({
          path: 'electron',
          namespace: 'stub',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `
            const electron = () => globalThis[Symbol.for(${JSON.stringify(runtimeKey)})];
            export const dialog = { showSaveDialog: (...args) => electron().showSaveDialog(...args) };
            export const desktopCapturer = { getSources: (...args) => electron().getSources(...args) };
            export const shell = { showItemInFolder: (path) => electron().reveal(path) };
          `,
        }));
      },
    },
  ],
});
const commands: typeof import('./lesson-recording') = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

function contents(id: number, onSend: (...args: unknown[]) => void = () => {}): WebContents {
  return {
    id,
    mainFrame: {},
    isDestroyed: () => false,
    send: onSend,
  } as unknown as WebContents;
}

function from(sender: WebContents, mainFrame = true): IpcMainInvokeEvent {
  return { sender, senderFrame: mainFrame ? sender.mainFrame : {} } as IpcMainInvokeEvent;
}

async function fixture(t: { after: (fn: () => Promise<void>) => void }) {
  const temp = await mkdtemp(join(tmpdir(), 'lesson-recording-ipc-'));
  const path = join(temp, 'trusted lesson.webm');
  const sent: unknown[] = [];
  const revealed: string[] = [];
  const main = contents(1, (_channel, status) => sent.push(status));
  const conferenceView = contents(2);
  const other = contents(3);
  const makeWindow = (webContents: WebContents) =>
    ({
      webContents,
      getMediaSourceId: () => 'window:1:0',
      isDestroyed: () => false,
    }) as BrowserWindow;
  const window = makeWindow(main);
  const otherWindow = makeWindow(other);
  let currentWindow = window;
  let writer: WebContents | null = conferenceView;
  let canSend = true;
  let sends = 0;
  const getMainWindow = () => currentWindow;
  const conference = {
    getRecordingWriter: () => writer,
    postToConference: () => {
      sends++;
      return canSend;
    },
  } as unknown as ConferenceController;
  let dialogs = 0;
  let beforeSourcesReturn = () => Promise.resolve();
  let beforeDialogReturn = () => Promise.resolve();
  Reflect.set(globalThis, Symbol.for(runtimeKey), {
    showSaveDialog: async () => {
      dialogs++;
      await beforeDialogReturn();
      return { filePath: path };
    },
    getSources: async () => {
      await beforeSourcesReturn();
      return [];
    },
    reveal: (file: string) => revealed.push(file),
  });

  t.after(async () => {
    Reflect.deleteProperty(globalThis, Symbol.for(runtimeKey));
    await rm(temp, { force: true, recursive: true });
  });

  const open = (event: IpcMainInvokeEvent, input: unknown = {}) =>
    commands.openLessonRecording(event, input, { getMainWindow, conference });

  const write = (event: IpcMainInvokeEvent, fileId: string) =>
    commands.writeLessonRecording(event, { fileId, bytes: Buffer.from('lesson') });

  const close = (event: IpcMainInvokeEvent, fileId: string, durationMs?: number) =>
    commands.closeLessonRecording(event, { fileId, durationMs });

  const report = (event: IpcMainInvokeEvent, value: unknown, target = getMainWindow) =>
    commands.reportLessonRecordingStatus(event, value, target, conference);

  return {
    temp,
    path,
    sent,
    revealed,
    conferenceView,
    main,
    other,
    getMainWindow,
    getOtherWindow: () => otherWindow,
    open,
    write,
    close,
    report,
    dialogs: () => dialogs,
    sends: () => sends,
    blockSources: (fn: () => Promise<void>) => (beforeSourcesReturn = fn),
    blockDialog: (fn: () => Promise<void>) => (beforeDialogReturn = fn),
    closeConference: () => (writer = null),
    replaceMain: () => (currentWindow = otherWindow),
    rejectSend: () => (canSend = false),
  };
}

for (const opener of ['conferenceView', 'main'] as const) {
  test(`recording opened by ${opener} is written by conference and revealed by main`, async (t) => {
    const f = await fixture(t);
    const opened = await f.open(from(f[opener]));
    assert.ok('fileId' in opened);
    const { fileId } = opened;
    const saved = {
      phase: 'saved',
      fileId,
      sizeBytes: 6,
      filename: 'untrusted',
      folder: 'untrusted',
    };
    const reveal = (event: IpcMainInvokeEvent, target = f.getMainWindow, id = fileId) =>
      commands.revealLessonRecording(event, { fileId: id, path: '/caller/cannot/pick' }, target);

    assert.equal(await f.write(from(f.main), fileId), false);
    assert.equal(await f.write(from(f.other), fileId), false);
    assert.equal(await f.write(from(f.conferenceView, false), fileId), false);
    assert.equal(await f.close(from(f.other), fileId), null);
    await commands.discardLessonRecording(from(f.other), { fileId });
    assert.equal(await f.write(from(f.conferenceView), fileId), true);
    assert.deepEqual(await f.close(from(f.conferenceView), fileId), {
      sizeBytes: 6,
      filename: 'trusted lesson.webm',
    });

    f.report(from(f.other), saved);
    f.report(from(f.conferenceView, false), saved);
    f.report(from(f.conferenceView), saved, f.getOtherWindow);
    assert.deepEqual(f.sent, []);
    f.report(from(f.conferenceView), saved);
    assert.deepEqual(f.sent, [
      {
        phase: 'saved',
        fileId,
        sizeBytes: 6,
        format: 'webm',
        filename: 'trusted lesson.webm',
        folder: f.temp,
      },
    ]);

    assert.equal(await reveal(from(f.conferenceView)), false);
    assert.equal(await reveal(from(f.main, false)), false);
    assert.equal(await reveal(from(f.main), f.getMainWindow, 'unknown'), false);
    assert.equal(await reveal(from(f.other), f.getOtherWindow), false);
    assert.equal(await reveal(from(f.main)), true);
    assert.deepEqual(f.revealed, [f.path]);
    assert.equal(await readFile(f.path, 'utf8'), 'lesson');
  });
}

test('records in the main window when the conference view is not open', async (t) => {
  const f = await fixture(t);
  f.closeConference();
  const opened = await f.open(from(f.main), { mimeType: 'video/webm' });
  assert.ok('fileId' in opened);
  const { fileId } = opened;
  assert.equal(f.sends(), 0);
  assert.deepEqual(f.sent, [
    {
      action: 'start',
      fileId,
      sourceId: 'window:1:0',
      audioSourceId: '',
      mimeType: 'video/webm',
    },
  ]);

  assert.equal(await f.write(from(f.conferenceView), fileId), false);
  assert.equal(await f.write(from(f.main), fileId), true);
  assert.deepEqual(await f.close(from(f.main), fileId), {
    sizeBytes: 6,
    filename: 'trusted lesson.webm',
  });

  f.sent.length = 0;
  f.report(from(f.conferenceView), { phase: 'saved', fileId });
  assert.deepEqual(f.sent, []);
  f.report(from(f.main), { phase: 'saved', fileId });
  assert.deepEqual(f.sent, [
    {
      phase: 'saved',
      fileId,
      sizeBytes: 6,
      format: 'webm',
      filename: 'trusted lesson.webm',
      folder: f.temp,
    },
  ]);
});

test('rejects a foreign window or subframe before showing the save dialog', async (t) => {
  const f = await fixture(t);
  const rejected = { error: 'conference_unavailable' };
  assert.deepEqual(await f.open(from(f.other)), rejected);
  assert.deepEqual(await f.open(from(f.main, false)), rejected);
  assert.deepEqual(await f.open(from(f.conferenceView, false)), rejected);
  assert.equal(f.dialogs(), 0);
});

for (const failure of ['size-mismatch', 'discard-after-write'] as const) {
  test(`${failure} retains a partial recording and reports a revealable error, not success`, async (t) => {
    const f = await fixture(t);
    const writer = from(f.conferenceView);
    const opened = await f.open(writer);
    assert.ok('fileId' in opened);
    const { fileId } = opened;
    assert.equal(await f.write(writer, fileId), true);
    if (failure === 'size-mismatch') {
      await truncate(f.path, 2);
      assert.equal(await f.close(writer, fileId), null);
    } else {
      await commands.discardLessonRecording(writer, { fileId });
    }
    assert.equal((await stat(f.path)).size, failure === 'size-mismatch' ? 2 : 6);
    f.report(writer, { phase: 'saved', fileId });
    assert.deepEqual(f.sent, []);
    f.report(writer, { phase: 'error', reason: 'sink_error', fileId });
    assert.deepEqual(f.sent, [
      {
        phase: 'error',
        reason: 'sink_error',
        fileId,
        filename: 'trusted lesson.webm',
        folder: f.temp,
      },
    ]);
    assert.equal(
      await commands.revealLessonRecording(from(f.main), { fileId }, f.getMainWindow),
      true,
    );
    assert.deepEqual(f.revealed, [f.path]);
  });
}

test('does not present an empty failed recording as a recoverable file', async (t) => {
  const f = await fixture(t);
  const writer = from(f.conferenceView);
  const opened = await f.open(writer);
  assert.ok('fileId' in opened);
  const { fileId } = opened;
  assert.equal(await f.close(writer, fileId), null);
  f.report(writer, { phase: 'error', reason: 'sink_error', fileId, folder: 'untrusted' });
  assert.deepEqual(f.sent, [{ phase: 'error', reason: 'sink_error' }]);
  assert.equal(
    await commands.revealLessonRecording(from(f.main), { fileId }, f.getMainWindow),
    false,
  );
});

function gate() {
  let open = () => {};
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

for (const stage of ['sources', 'dialog'] as const) {
  for (const existing of [false, true]) {
    test(`stale save during ${stage} leaves ${existing ? 'existing file' : 'new path'} untouched`, async (t) => {
      const f = await fixture(t);
      if (existing) await writeFile(f.path, 'existing recording');
      const entered = gate();
      const resume = gate();
      const block = async () => {
        entered.open();
        await resume.wait;
      };
      if (stage === 'sources') f.blockSources(block);
      else f.blockDialog(block);

      const pending = f.open(from(f.main));
      await entered.wait;
      if (stage === 'sources') f.closeConference();
      else f.replaceMain();
      resume.open();

      assert.deepEqual(await pending, { error: 'conference_unavailable' });
      assert.equal(f.dialogs(), stage === 'dialog' ? 1 : 0);
      assert.equal(f.sends(), 0);
      if (existing) assert.equal(await readFile(f.path, 'utf8'), 'existing recording');
      else await assert.rejects(stat(f.path), { code: 'ENOENT' });
    });
  }
}

test('rejected conference command leaves the chosen file untouched', async (t) => {
  const f = await fixture(t);
  await writeFile(f.path, 'existing recording');
  f.rejectSend();
  assert.deepEqual(await f.open(from(f.conferenceView)), { error: 'conference_unavailable' });
  assert.equal(f.dialogs(), 1);
  assert.equal(f.sends(), 1);
  assert.equal(await readFile(f.path, 'utf8'), 'existing recording');
});

for (const cancelled of ['discard', 'close', 'stale-first-write'] as const) {
  test(`${cancelled} before the first chunk cannot replace or unlink an existing file`, async (t) => {
    const f = await fixture(t);
    await writeFile(f.path, 'existing recording');
    const opened = await f.open(from(f.main));
    assert.ok('fileId' in opened);
    const { fileId } = opened;
    const event = from(f.conferenceView);
    if (cancelled === 'stale-first-write') {
      f.replaceMain();
      assert.equal(await f.write(event, fileId), false);
    }
    if (cancelled === 'close') assert.equal(await f.close(event, fileId), null);
    else await commands.discardLessonRecording(event, { fileId });
    assert.equal(await readFile(f.path, 'utf8'), 'existing recording');
    assert.equal(
      await commands.revealLessonRecording(from(f.main), { fileId }, f.getMainWindow),
      false,
    );
  });
}

for (const [mimeType, durationMs, expectedOutcome] of [
  ['video/webm;codecs=vp9', 6000, 'original'],
  ['video/mp4', 6000, undefined],
  ['video/webm', 10 ** 15, undefined],
] as const) {
  test(`close and status preserve compatibility for ${mimeType} at ${durationMs}ms`, async (t) => {
    const f = await fixture(t);
    const writer = from(f.conferenceView);
    const opened = await f.open(writer, { mimeType });
    assert.ok('fileId' in opened);
    const { fileId } = opened;
    assert.equal(await f.write(writer, fileId), true);
    assert.deepEqual(await f.close(writer, fileId, durationMs), {
      filename: 'trusted lesson.webm',
      sizeBytes: 6,
      ...(expectedOutcome ? { webmPreparation: expectedOutcome } : {}),
    });
    f.report(writer, { phase: 'saved', fileId, sizeBytes: 0, webmPreparation: 'seekable' });
    assert.deepEqual(f.sent, [
      {
        phase: 'saved',
        fileId,
        sizeBytes: 6,
        format: 'webm',
        filename: 'trusted lesson.webm',
        folder: f.temp,
        ...(expectedOutcome ? { webmPreparation: expectedOutcome } : {}),
      },
    ]);
    assert.equal(await readFile(f.path, 'utf8'), 'lesson');
  });
}
