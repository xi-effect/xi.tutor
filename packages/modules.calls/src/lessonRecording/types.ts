export type RecordingFormat = 'webm' | 'mp4';

export type LessonRecordingFailureReason =
  | 'capture_denied'
  | 'capture_unsupported'
  | 'desktop_rejected'
  | 'recorder_error'
  | 'sink_error'
  | 'conference_unavailable'
  | 'unknown';

export type BrowserRecordingPartialReason = 'storage_full' | 'memory_limit' | 'write_error';

export interface BrowserRecordingDownload {
  readonly id: string;
  readonly filename: string;
  readonly storage: 'opfs' | 'memory';
  readonly expiresAt: number;
  readonly partial?: boolean;
  readonly partialReason?: BrowserRecordingPartialReason;
  download(): void;
  /** Releases this handle, not the disk-backed recording. */
  dispose(): void;
}

export type RecordingFile = {
  sizeBytes: number;
  filename: string;
  download?: BrowserRecordingDownload;
  fileId?: string;
};

export type RecordingResult = RecordingFile & {
  format: RecordingFormat;
  mimeType: string;
  durationSeconds: number;
};

/**
 * Куда пишутся куски записи.
 * Браузер стримит в OPFS и в конце отдаёт файл на скачивание.
 * Electron пишет в выбранный файл сразу — тот же контракт, без накопления ролика в RAM.
 */
export interface RecordingSink {
  readonly volatile?: boolean;
  write(chunk: Blob): Promise<void>;
  finalize(durationMs: number): Promise<RecordingFile>;
  finalizePartial?(durationMs: number): Promise<RecordingFile>;
  abort(): Promise<void>;
}
