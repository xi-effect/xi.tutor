import {
  type BrowserWindow,
  desktopCapturer,
  dialog,
  shell,
  type IpcMainInvokeEvent,
  type WebContents,
} from 'electron';
import { randomUUID } from 'node:crypto';
import { createWriteStream, type WriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { EVENTS } from '../shared/channels';
import type { ConferenceController } from './conference/controller';
import { sendToRenderer } from './send';
import { finishLessonRecordingFile } from './lesson-recording-file';
import { prepareSavedWebm, type LessonWebmPreparation } from './lesson-recording-webm';
import {
  canOpenRecording,
  canReportRecording,
  canRevealRecording,
  canWriteRecording,
  type RecordingAccess,
} from './lesson-recording-access';

const MAX_CHUNK_BYTES = 8 * 1024 * 1024;
const MAX_RECENT_RECORDINGS = 20;
const MAX_DURATION_MS = 24 * 60 * 60 * 1000;

type Session = {
  stream: WriteStream | null;
  path: string;
  bytes: number;
  closed: boolean;
  access: RecordingAccess;
  isTargetCurrent: () => boolean;
  expectsWebm: boolean;
};

const sessions = new Map<string, Session>();
// Только пути из системного диалога, никогда не принимаем путь от renderer.
type RecentRecording = {
  path: string;
  access: RecordingAccess;
  incomplete: boolean;
  sizeBytes?: number;
  webmPreparation?: LessonWebmPreparation;
};

const recentRecordings = new Map<string, RecentRecording>();
let systemAudioArmedUntil = 0;

/** Следующий getDisplayMedia в течение нескольких секунд забирает системный звук. */
export function armLessonSystemAudio(): void {
  systemAudioArmedUntil = Date.now() + 8_000;
}

export function takeLessonSystemAudio(): boolean {
  if (Date.now() > systemAudioArmedUntil) return false;
  systemAudioArmedUntil = 0;
  return true;
}

/** LiveKit сейчас в отдельном виде конференции, а если его нет — в главном окне. */
function recordingWriter(
  conference: ConferenceController,
  main: WebContents | null | undefined,
): WebContents | null {
  const conferenceWriter = conference.getRecordingWriter();
  if (conferenceWriter) return conferenceWriter;
  if (!main || main.isDestroyed()) return null;
  return main;
}

function isRecordingWriter(event: IpcMainInvokeEvent, writer: WebContents | null): boolean {
  return Boolean(
    writer &&
    event.senderFrame &&
    event.senderFrame === event.sender.mainFrame &&
    event.sender === writer,
  );
}

function postRecordingCommand(
  writer: WebContents,
  conference: ConferenceController,
  payload: unknown,
): boolean {
  if (conference.getRecordingWriter() === writer) {
    return conference.postToConference(EVENTS.recordingCommand, payload);
  }
  if (writer.isDestroyed()) return false;
  sendToRenderer(writer, EVENTS.recordingCommand, payload);
  return true;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function safeName(name: string): string {
  const cleaned = name.replace(/[/\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 180);
  return cleaned || 'sovlium lesson.webm';
}

function readBytes(value: unknown): Buffer | null {
  if (Buffer.isBuffer(value)) {
    return value.byteLength > MAX_CHUNK_BYTES ? null : value;
  }
  if (value instanceof Uint8Array) {
    if (value.byteLength > MAX_CHUNK_BYTES) return null;
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

function rememberFile(
  fileId: string,
  session: Session,
  incomplete: boolean,
  saved?: Pick<RecentRecording, 'sizeBytes' | 'webmPreparation'>,
): void {
  recentRecordings.set(fileId, {
    path: session.path,
    access: session.access,
    incomplete,
    ...saved,
  });
  if (recentRecordings.size > MAX_RECENT_RECORDINGS) {
    const oldest = recentRecordings.keys().next().value;
    if (oldest) recentRecordings.delete(oldest);
  }
}

async function preservePartialFile(fileId: string, session: Session): Promise<void> {
  const file = await stat(session.path).catch(() => null);
  if (file?.isFile() && file.size > 0) rememberFile(fileId, session, true);
}

async function discardSession(fileId: string): Promise<void> {
  const session = sessions.get(fileId);
  if (!session) return;
  sessions.delete(fileId);
  session.closed = true;
  if (!session.stream) return;
  await finishLessonRecordingFile(session.stream, session.path, session.bytes);
  await preservePartialFile(fileId, session);
}

export async function openLessonRecording(
  event: IpcMainInvokeEvent,
  input: unknown,
  options: {
    getMainWindow: () => BrowserWindow | null;
    conference: ConferenceController;
  },
): Promise<{ fileId: string } | { error: 'cancelled' | 'conference_unavailable' }> {
  const main = options.getMainWindow();
  const mainContents = main && !main.isDestroyed() ? main.webContents : null;
  const writer = recordingWriter(options.conference, mainContents);
  if (!main || main.isDestroyed() || !mainContents || !writer) {
    return { error: 'conference_unavailable' };
  }

  const isTargetCurrent = () =>
    options.getMainWindow() === main &&
    !main.isDestroyed() &&
    main.webContents === mainContents &&
    recordingWriter(options.conference, mainContents) === writer &&
    !writer.isDestroyed();
  const canStillOpen = () => isTargetCurrent() && canOpenRecording(event, mainContents, writer);
  if (!canStillOpen()) return { error: 'conference_unavailable' };

  let audioSourceId = '';
  try {
    const screens = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1, height: 1 },
      fetchWindowIcons: false,
    });
    audioSourceId = screens[0]?.id ?? '';
  } catch {
    // Запись без системного звука остаётся доступной.
  }
  if (!canStillOpen()) return { error: 'conference_unavailable' };

  let sourceId: string;
  try {
    sourceId = main.getMediaSourceId();
  } catch {
    return { error: 'conference_unavailable' };
  }
  if (!sourceId) return { error: 'conference_unavailable' };

  const record = asRecord(input);
  const defaultName = safeName(typeof record.defaultName === 'string' ? record.defaultName : '');
  const mimeType = typeof record.mimeType === 'string' ? record.mimeType.slice(0, 120) : '';
  const result = await dialog
    .showSaveDialog(main, {
      defaultPath: defaultName,
      filters: [
        { name: 'WebM', extensions: ['webm'] },
        { name: 'MP4', extensions: ['mp4'] },
      ],
    })
    .catch(() => null);
  if (!canStillOpen() || !result) return { error: 'conference_unavailable' };
  if (result.canceled || !result.filePath) return { error: 'cancelled' };

  const fileId = randomUUID();
  sessions.set(fileId, {
    // Не трогаем выбранный файл до первого непустого блока записи.
    stream: null,
    path: result.filePath,
    bytes: 0,
    closed: false,
    access: { writerId: writer.id, mainId: mainContents.id },
    isTargetCurrent,
    expectsWebm: mimeType ? /^video\/webm(?:\s*;|$)/i.test(mimeType) : /\.webm$/i.test(defaultName),
  });

  const sent = postRecordingCommand(writer, options.conference, {
    action: 'start',
    fileId,
    sourceId,
    audioSourceId,
    mimeType,
  });

  if (!sent) {
    sessions.delete(fileId);
    return { error: 'conference_unavailable' };
  }

  return { fileId };
}

export function writeLessonRecording(event: IpcMainInvokeEvent, input: unknown): Promise<boolean> {
  const record = asRecord(input);
  const fileId = typeof record.fileId === 'string' ? record.fileId : '';
  const session = sessions.get(fileId);
  const bytes = readBytes(record.bytes);
  if (!session || !canWriteRecording(event, session.access) || session.closed || !bytes) {
    return Promise.resolve(false);
  }

  if (!bytes.byteLength) return Promise.resolve(true);

  if (!session.stream) {
    if (!session.isTargetCurrent()) return Promise.resolve(false);
    const stream = createWriteStream(session.path);
    stream.on('error', () => {
      session.closed = true;
    });
    session.stream = stream;
  }
  const stream = session.stream;

  return new Promise((resolve) => {
    stream.write(bytes, (error) => {
      if (error) {
        session.closed = true;
        resolve(false);
        return;
      }
      session.bytes += bytes.byteLength;
      resolve(true);
    });
  });
}

export async function closeLessonRecording(
  event: IpcMainInvokeEvent,
  input: unknown,
): Promise<{
  sizeBytes: number;
  filename: string;
  webmPreparation?: LessonWebmPreparation;
} | null> {
  const { fileId, durationMs } = asRecord(input);
  if (typeof fileId !== 'string') return null;
  const session = sessions.get(fileId);
  if (!session || !canWriteRecording(event, session.access)) return null;
  sessions.delete(fileId);
  session.closed = true;
  if (!session.stream) return null;
  const file = await finishLessonRecordingFile(session.stream, session.path, session.bytes);
  if (file === null) {
    await preservePartialFile(fileId, session);
    return null;
  }

  const shouldPrepare =
    session.expectsWebm &&
    typeof durationMs === 'number' &&
    Number.isSafeInteger(durationMs) &&
    durationMs >= 0 &&
    durationMs <= MAX_DURATION_MS;
  const saved = shouldPrepare
    ? await prepareSavedWebm(session.path, durationMs, file)
    : { sizeBytes: Number(file.size) };
  rememberFile(fileId, session, false, saved);
  return { ...saved, filename: basename(session.path) };
}

export async function revealLessonRecording(
  event: IpcMainInvokeEvent,
  input: unknown,
  getMainWindow: () => BrowserWindow | null,
): Promise<boolean> {
  const fileId = asRecord(input).fileId;
  if (typeof fileId !== 'string') return false;
  const recording = recentRecordings.get(fileId);
  if (!recording || !canRevealRecording(event, getMainWindow()?.webContents, recording.access)) {
    return false;
  }
  try {
    if (!(await stat(recording.path)).isFile()) return false;
    shell.showItemInFolder(recording.path);
    return true;
  } catch {
    return false;
  }
}

export async function discardLessonRecording(
  event: IpcMainInvokeEvent,
  input: unknown,
): Promise<void> {
  const fileId = asRecord(input).fileId;
  if (typeof fileId !== 'string') return;
  const session = sessions.get(fileId);
  if (session && canWriteRecording(event, session.access)) await discardSession(fileId);
}

export function requestLessonRecordingStop(
  event: IpcMainInvokeEvent,
  conference: ConferenceController,
  getMainWindow: () => BrowserWindow | null,
): void {
  const main = getMainWindow();
  const writer = recordingWriter(conference, main && !main.isDestroyed() ? main.webContents : null);
  if (!writer || isRecordingWriter(event, writer)) return;
  postRecordingCommand(writer, conference, { action: 'stop' });
}

function readStatus(value: unknown): Record<string, unknown> | null {
  const record = asRecord(value);
  if (record.phase === 'recording' && typeof record.startedAt === 'number') {
    return { phase: 'recording', startedAt: record.startedAt };
  }
  if (record.phase === 'saved') {
    return {
      phase: 'saved',
      sizeBytes: typeof record.sizeBytes === 'number' ? record.sizeBytes : 0,
      format: record.format === 'mp4' ? 'mp4' : 'webm',
      filename: typeof record.filename === 'string' ? record.filename.slice(0, 180) : '',
    };
  }
  if (record.phase === 'error' && typeof record.reason === 'string') {
    return { phase: 'error', reason: record.reason.slice(0, 80) };
  }
  if (record.phase === 'idle') return { phase: 'idle' };
  return null;
}

export function reportLessonRecordingStatus(
  event: IpcMainInvokeEvent,
  input: unknown,
  getMainWindow: () => BrowserWindow | null,
  conference: ConferenceController,
): void {
  const target = getMainWindow()?.webContents;
  if (!isRecordingWriter(event, recordingWriter(conference, target))) return;
  const status = readStatus(input);
  if (!status) return;
  const fileId = asRecord(input).fileId;
  if (typeof fileId === 'string' && (status.phase === 'saved' || status.phase === 'error')) {
    const recording = recentRecordings.get(fileId);
    if (
      recording &&
      recording.incomplete === (status.phase === 'error') &&
      canReportRecording(event, target, recording.access)
    ) {
      status.fileId = fileId;
      status.filename = basename(recording.path);
      status.folder = dirname(recording.path);
      if (status.phase === 'saved') {
        if (recording.sizeBytes !== undefined) status.sizeBytes = recording.sizeBytes;
        if (recording.webmPreparation) status.webmPreparation = recording.webmPreparation;
      }
    } else if (status.phase === 'saved') {
      // Новые клиенты передают ID: не подтверждаем чужую или непроверенную запись.
      return;
    }
  }
  sendToRenderer(target, EVENTS.recordingStatus, status);
}

export function reportLessonRecordingPresence(
  event: IpcMainInvokeEvent,
  input: unknown,
  getMainWindow: () => BrowserWindow | null,
  conference: ConferenceController,
): void {
  const target = getMainWindow()?.webContents;
  if (!isRecordingWriter(event, recordingWriter(conference, target))) return;
  const record = asRecord(input);
  if (typeof record.active !== 'boolean') return;
  sendToRenderer(target, EVENTS.recordingPresence, {
    active: record.active,
    startedAt: record.active && typeof record.startedAt === 'number' ? record.startedAt : null,
  });
}
