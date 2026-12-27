/// <reference lib="dom.asynciterable" />

import type {
  BrowserRecordingDownload,
  BrowserRecordingPartialReason,
  RecordingSink,
} from './types';
import { applyWebmRemuxPlan } from 'common.webm-seek';
import { prepareWebmDownload, withWebmDuration } from './webmDuration';
import { decodeWebmRemuxSidecar, encodeWebmRemuxSidecar } from './webmRemuxSidecar';

const DOWNLOAD_WINDOW_MS = 60 * 60_000;
const OPFS_RETENTION_MS = 24 * DOWNLOAD_WINDOW_MS;
const RECORDINGS_DIRECTORY = 'sovlium-lesson-recordings';
const RECORDING_ID = /^(\d+)-[a-f0-9-]{36}$/;
const RAW_FILE = 'raw';
const PREPARED_FILE = 'prepared';
const MANIFEST_FILE = 'ready.json';
const WEBM_INDEX_FILE = 'webm-index.v1';
const WRITER_GUARD = 'writer.lock';
const UNGUARDED_WRITER = 'writer-unprotected';
const MEMORY_LIMIT_BYTES = 128 * 1024 * 1024;
const RESCUE_PREFIX_BYTES = 8 * 1024 * 1024;

type Manifest = {
  filename: string;
  expiresAt: number;
  sizeBytes: number;
  source: typeof RAW_FILE | typeof PREPARED_FILE;
  indexVersion?: 1;
  partialReason?: BrowserRecordingPartialReason;
};

const mimeType = (filename: string) => (filename.endsWith('.mp4') ? 'video/mp4' : 'video/webm');

function triggerDownload(url: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
  }
}

function prepareDownload(
  id: string,
  blob: Blob,
  filename: string,
  storage: BrowserRecordingDownload['storage'],
  expiresAt: number,
  partialReason?: BrowserRecordingPartialReason,
): BrowserRecordingDownload {
  let payload: Blob | null = blob;
  let url: string | null = null;
  let revokeTimer: number | undefined;
  const revoke = () => {
    if (url) URL.revokeObjectURL(url);
    url = null;
  };

  return {
    id,
    filename,
    storage,
    expiresAt,
    ...(partialReason ? { partial: true, partialReason } : {}),
    download() {
      if (!payload || Date.now() >= expiresAt) throw new Error('recording_unavailable');
      url ??= URL.createObjectURL(payload);
      // Completion is not observable from the page. Keep the URL alive independently of
      // expiration/dismissal, especially for downloads started near the end of the offer.
      window.clearTimeout(revokeTimer);
      revokeTimer = window.setTimeout(revoke, DOWNLOAD_WINDOW_MS);
      triggerDownload(url, filename);
    },
    dispose() {
      payload = null;
      // The timer owns any active URL. OPFS removal is handled separately, never here.
    },
  };
}

async function accountDirectory(ownerId: string): Promise<FileSystemDirectoryHandle> {
  if (!ownerId) throw new Error('recording_owner_required');
  const storage = await navigator.storage.getDirectory();
  const root = await storage.getDirectoryHandle(RECORDINGS_DIRECTORY, { create: true });
  return root.getDirectoryHandle(`account-${encodeURIComponent(ownerId)}`, { create: true });
}

function lockName(ownerId: string, id: string): string {
  return `${RECORDINGS_DIRECTORY}:${encodeURIComponent(ownerId)}:${id}`;
}

/** Keep lazy cleanup from touching a very long recording in another tab. */
async function holdWriterLock(ownerId: string, id: string): Promise<() => void> {
  const locks = navigator.locks;
  if (!locks) return () => undefined;
  return new Promise((resolve, reject) => {
    void locks
      .request(
        lockName(ownerId, id),
        () => new Promise<void>((release) => resolve(() => release())),
      )
      .catch(reject);
  });
}

function partialReason(value: unknown): BrowserRecordingPartialReason | undefined {
  return value === 'storage_full' || value === 'memory_limit' || value === 'write_error'
    ? value
    : undefined;
}

function classifyStorageError(error: unknown): BrowserRecordingPartialReason {
  return error instanceof DOMException && error.name === 'QuotaExceededError'
    ? 'storage_full'
    : 'write_error';
}

async function existingFile(
  directory: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemFileHandle | null> {
  try {
    return await directory.getFileHandle(name);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null;
    throw error;
  }
}

/** Some OPFS implementations silently ignore unknown options. Verify exclusion, not just syntax. */
async function tryExclusiveGuard(
  handle: FileSystemFileHandle,
): Promise<(() => Promise<void>) | null> {
  const options = { keepExistingData: false, mode: 'exclusive' } as const;
  const first = await handle.createWritable(options).catch(() => null);
  if (!first) return null;
  try {
    const second = await handle.createWritable(options);
    await second.abort().catch(() => undefined);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NoModificationAllowedError') {
      return () => first.abort().catch(() => undefined);
    }
  }
  await first.abort().catch(() => undefined);
  return null;
}

async function readManifest(directory: FileSystemDirectoryHandle): Promise<Manifest | null> {
  try {
    const file = await (await directory.getFileHandle(MANIFEST_FILE)).getFile();
    if (file.size === 0 || file.size > 4096) return null;
    const value = JSON.parse(await file.text()) as Partial<Manifest>;
    if (
      typeof value.filename === 'string' &&
      value.filename.length > 0 &&
      typeof value.expiresAt === 'number' &&
      Number.isFinite(value.expiresAt) &&
      typeof value.sizeBytes === 'number' &&
      Number.isSafeInteger(value.sizeBytes) &&
      value.sizeBytes > 0 &&
      (value.source === RAW_FILE || value.source === PREPARED_FILE)
    ) {
      return {
        filename: value.filename,
        expiresAt: value.expiresAt,
        sizeBytes: value.sizeBytes,
        source: value.source,
        ...(value.indexVersion === 1 ? { indexVersion: 1 } : {}),
        ...(partialReason(value.partialReason)
          ? { partialReason: partialReason(value.partialReason) }
          : {}),
      };
    }
  } catch {
    // A missing/uncommitted/malformed manifest does not prove a recording is ready.
  }
  return null;
}

async function writeFile(
  directory: FileSystemDirectoryHandle,
  name: string,
  data: Blob | string,
): Promise<FileSystemFileHandle> {
  const handle = await directory.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  try {
    await writable.write(data);
    await writable.close();
    return handle;
  } catch (error) {
    await writable.abort().catch(() => undefined);
    await directory.removeEntry(name).catch(() => undefined);
    throw error;
  }
}

async function removeRecording(root: FileSystemDirectoryHandle, id: string): Promise<void> {
  await root.removeEntry(id, { recursive: true }).catch(() => undefined);
}

async function pruneRecording(
  root: FileSystemDirectoryHandle,
  ownerId: string,
  id: string,
  directory: FileSystemDirectoryHandle,
  manifest: Manifest | null,
  now: number,
): Promise<void> {
  if (manifest) {
    if (manifest.expiresAt + OPFS_RETENTION_MS - DOWNLOAD_WINDOW_MS <= now) {
      await removeRecording(root, id);
    }
    return;
  }
  const createdAt = Number(RECORDING_ID.exec(id)?.[1]);
  if (!createdAt || now - createdAt < OPFS_RETENTION_MS) return;
  if (await existingFile(directory, UNGUARDED_WRITER)) return;
  const guardHandle = await existingFile(directory, WRITER_GUARD);
  if (guardHandle) {
    const release = await tryExclusiveGuard(guardHandle);
    if (!release) return;
    let orphan: boolean;
    try {
      // Re-read under the same native exclusion mechanism as the writer.
      orphan = !(await readManifest(directory));
    } finally {
      await release();
    }
    // Recording IDs are single-use: after observing it unlocked no writer reopens it.
    if (orphan) await removeRecording(root, id);
    return;
  }
  // Existing entries recorded with Web Locks use the previous protocol.
  if (!navigator.locks) return;
  await navigator.locks.request(lockName(ownerId, id), { ifAvailable: true }, async (lock) => {
    if (lock && !(await readManifest(directory))) await removeRecording(root, id);
  });
}

async function scanRecordings(
  root: FileSystemDirectoryHandle,
  ownerId: string,
  restore: boolean,
): Promise<BrowserRecordingDownload[]> {
  const recordings: BrowserRecordingDownload[] = [];
  for await (const [id, entry] of root.entries()) {
    if (!RECORDING_ID.test(id) || entry.kind !== 'directory') continue;
    try {
      const directory = await root.getDirectoryHandle(id);
      const manifest = await readManifest(directory);
      const now = Date.now();
      await pruneRecording(root, ownerId, id, directory, manifest, now);
      if (!restore || !manifest || manifest.expiresAt <= now) continue;
      const file = await (await directory.getFileHandle(manifest.source)).getFile();
      if (file.size !== manifest.sizeBytes) continue;
      const raw = file.slice(0, file.size, mimeType(manifest.filename));
      let blob = raw;
      if (manifest.source === RAW_FILE && manifest.indexVersion === 1 && !manifest.partialReason) {
        try {
          const index = await (await directory.getFileHandle(WEBM_INDEX_FILE)).getFile();
          const plan = await decodeWebmRemuxSidecar(index, raw.size);
          if (plan) blob = applyWebmRemuxPlan(raw, plan);
        } catch {
          // Missing, unreadable, or invalid sidecar: download the unchanged media immediately.
        }
      }
      // Legacy duration-only metadata intentionally falls back to raw instead of rescanning.
      if (manifest.expiresAt > Date.now()) {
        recordings.push(
          prepareDownload(
            id,
            blob,
            manifest.filename,
            'opfs',
            manifest.expiresAt,
            manifest.partialReason,
          ),
        );
      }
    } catch {
      // The file may have been cleared while scanning. Preserve other recoverable recordings.
    }
  }
  return recordings.sort((left, right) => left.expiresAt - right.expiresAt);
}

/** Ready files are recoverable in the same browser and tutor account for one hour. */
export async function restoreBrowserRecordingDownloads(
  ownerId: string,
): Promise<BrowserRecordingDownload[]> {
  try {
    return await scanRecordings(await accountDirectory(ownerId), ownerId, true);
  } catch {
    return [];
  }
}

async function createOpfsSink(filename: string, ownerId: string): Promise<RecordingSink> {
  const root = await accountDirectory(ownerId);
  void scanRecordings(root, ownerId, false).catch(() => undefined);
  const id = `${Date.now()}-${crypto.randomUUID()}`;
  const hasWebLocks = Boolean(navigator.locks);
  const releaseWebLock = await holdWriterLock(ownerId, id);
  let releaseFileLock: (() => Promise<void>) | null = null;
  const release = async () => {
    try {
      await releaseFileLock?.();
    } finally {
      releaseWebLock();
    }
  };
  const { directory, handle, writable } = await (async () => {
    try {
      const directory = await root.getDirectoryHandle(id, { create: true });
      if (!hasWebLocks) {
        const guard = await directory.getFileHandle(WRITER_GUARD, { create: true });
        releaseFileLock = await tryExclusiveGuard(guard);
        if (!releaseFileLock) {
          // A suspended tab cannot renew a lease. Leave uncertain directories alone rather
          // than allowing another tab to delete a still-active recording after a timeout.
          await directory.getFileHandle(UNGUARDED_WRITER, { create: true });
        }
      }
      const handle = await directory.getFileHandle(RAW_FILE, { create: true });
      const writable = await handle.createWritable();
      return { directory, handle, writable };
    } catch (error) {
      await release();
      await removeRecording(root, id);
      throw error;
    }
  })();
  let sizeBytes = 0;
  let settled = false;
  let writeFailure: BrowserRecordingPartialReason | undefined;
  let prefixSize = 0;
  const prefix: Blob[] = [];

  const finish = async (durationMs: number, interrupted = false) => {
    if (settled) throw new Error('sink_error');
    settled = true;
    let failure = writeFailure ?? (interrupted ? 'write_error' : undefined);
    let knownEmpty = false;
    try {
      try {
        await writable.close();
      } catch (error) {
        failure ??= classifyStorageError(error);
        await writable.abort().catch(() => undefined);
      }

      // An OPFS writer may roll back its unpublished swap completely on quota/close failure.
      // Salvage committed bytes first, otherwise use only the bounded beginning of the stream.
      const raw = await handle.getFile().catch(() => null);
      knownEmpty = raw?.size === 0;
      const expiresAt = Date.now() + DOWNLOAD_WINDOW_MS;
      if (!raw?.size) {
        if (!prefix.length) throw new Error('sink_error');
        const preview = new Blob(prefix, { type: mimeType(filename) });
        return {
          sizeBytes: preview.size,
          filename,
          download: prepareDownload(
            id,
            preview,
            filename,
            'memory',
            expiresAt,
            failure ?? 'write_error',
          ),
        };
      }
      if (raw.size !== sizeBytes) failure ??= 'write_error';

      const original = raw.slice(0, raw.size, mimeType(filename));
      let payload = original;
      let indexVersion: Manifest['indexVersion'];
      if (!failure && durationMs > 0 && Number.isFinite(durationMs)) {
        const prepared = await prepareWebmDownload(original, durationMs).catch(() => ({
          blob: original,
          plan: undefined,
        }));
        payload = prepared.blob;
        if (prepared.plan) {
          try {
            await writeFile(directory, WEBM_INDEX_FILE, encodeWebmRemuxSidecar(prepared.plan));
            indexVersion = 1;
          } catch {
            // Keep the prepared download for this tab; reload can still offer the raw media.
          }
        }
      }
      let storage: BrowserRecordingDownload['storage'] = 'memory';
      try {
        const manifest: Manifest = {
          filename,
          sizeBytes: raw.size,
          expiresAt,
          source: RAW_FILE,
          ...(indexVersion ? { indexVersion } : {}),
          ...(failure ? { partialReason: failure } : {}),
        };
        await writeFile(directory, MANIFEST_FILE, JSON.stringify(manifest));
        storage = 'opfs';
      } catch {
        // Current tab can still offer the file even if quota prevents committing its manifest.
      }
      return {
        sizeBytes: payload.size,
        filename,
        download: prepareDownload(id, payload, filename, storage, expiresAt, failure),
      };
    } finally {
      prefix.length = 0;
      await release();
      if (knownEmpty) await removeRecording(root, id);
    }
  };

  return {
    async write(chunk) {
      if (settled || chunk.size === 0) return;
      if (writeFailure) throw new Error('sink_error');
      const rescueBytes = Math.min(chunk.size, RESCUE_PREFIX_BYTES - prefixSize);
      if (rescueBytes > 0) {
        try {
          // A slice may pin its whole source. Copy only the final slice when it crosses the cap.
          const rescue =
            rescueBytes === chunk.size
              ? chunk
              : new Blob([await chunk.slice(0, rescueBytes).arrayBuffer()]);
          prefix.push(rescue);
          prefixSize += rescue.size;
        } catch {
          // The rescue cache must not interfere with the OPFS write.
        }
      }
      try {
        await writable.write(chunk);
        sizeBytes += chunk.size;
      } catch (error) {
        writeFailure = classifyStorageError(error);
        throw error;
      }
    },
    finalize: finish,
    finalizePartial: (durationMs) => finish(durationMs, true),
    async abort() {
      if (settled) return;
      settled = true;
      prefix.length = 0;
      try {
        await writable.abort().catch(() => undefined);
      } finally {
        await release();
        await removeRecording(root, id);
      }
    },
  };
}

function createMemorySink(filename: string): RecordingSink {
  const chunks: Blob[] = [];
  let sizeBytes = 0;
  let reachedLimit = false;
  let settled = false;
  const finish = async (durationMs: number, interrupted = false) => {
    if (settled) throw new Error('sink_error');
    settled = true;
    const blob = new Blob(chunks, { type: mimeType(filename) });
    chunks.length = 0;
    if (blob.size === 0) throw new Error('sink_error');
    const failure = reachedLimit ? 'memory_limit' : interrupted ? 'write_error' : undefined;
    const file = failure ? blob : await withWebmDuration(blob, durationMs).catch(() => blob);
    return {
      sizeBytes: file.size,
      filename,
      download: prepareDownload(
        crypto.randomUUID(),
        file,
        filename,
        'memory',
        Date.now() + DOWNLOAD_WINDOW_MS,
        failure,
      ),
    };
  };
  return {
    volatile: true,
    async write(chunk) {
      if (settled || chunk.size === 0) return;
      if (chunk.size > MEMORY_LIMIT_BYTES - sizeBytes) {
        reachedLimit = true;
        throw new DOMException('Recording memory limit reached', 'QuotaExceededError');
      }
      chunks.push(chunk);
      sizeBytes += chunk.size;
    },
    finalize: finish,
    finalizePartial: (durationMs) => finish(durationMs, true),
    async abort() {
      settled = true;
      chunks.length = 0;
    },
  };
}

/** Streams into account-scoped OPFS if available, otherwise keeps chunks in the current tab. */
export async function createBrowserRecordingSink(
  filename: string,
  ownerId: string,
): Promise<RecordingSink> {
  try {
    return await createOpfsSink(filename, ownerId);
  } catch {
    return createMemorySink(filename);
  }
}
