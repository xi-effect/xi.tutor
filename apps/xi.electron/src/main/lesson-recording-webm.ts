import { randomUUID } from 'node:crypto';
import { lstatSync, renameSync, unlinkSync, type BigIntStats } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { planWebmSeekable } from 'common.webm-seek';

const READ_WINDOW = 64 * 1024;
const COPY_WINDOW = 256 * 1024;
const MAX_HEADER_BYTES = 4 * 1024 * 1024;

export type LessonWebmPreparation = 'seekable' | 'original';

function sameSnapshot(current: BigIntStats, expected: BigIntStats): boolean {
  return (
    current.isFile() &&
    current.dev === expected.dev &&
    current.ino === expected.ino &&
    current.size === expected.size &&
    current.mtimeNs === expected.mtimeNs &&
    current.ctimeNs === expected.ctimeNs &&
    current.nlink === expected.nlink
  );
}

async function readExactly(file: FileHandle, buffer: Uint8Array, position: number): Promise<void> {
  let offset = 0;
  while (offset < buffer.byteLength) {
    const { bytesRead } = await file.read(
      buffer,
      offset,
      buffer.byteLength - offset,
      position + offset,
    );
    if (!bytesRead) throw new Error('incomplete_webm_read');
    offset += bytesRead;
  }
}

async function writeExactly(file: FileHandle, buffer: Uint8Array): Promise<void> {
  let offset = 0;
  while (offset < buffer.byteLength) {
    const { bytesWritten } = await file.write(buffer, offset, buffer.byteLength - offset, null);
    if (!bytesWritten) throw new Error('incomplete_webm_write');
    offset += bytesWritten;
  }
}

/** Adds WebM navigation metadata to a closed file without modifying the source in place. */
export async function prepareSavedWebm(
  path: string,
  durationMs: number,
  original: BigIntStats,
): Promise<{ sizeBytes: number; webmPreparation: LessonWebmPreparation }> {
  const sizeBytes = Number(original.size);
  const fallback = { sizeBytes, webmPreparation: 'original' } as const;
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || !original.isFile()) return fallback;

  let input: FileHandle | undefined;
  let output: FileHandle | undefined;
  let tempPath: string | undefined;
  let tempIdentity: BigIntStats | undefined;
  try {
    if (
      original.nlink !== 1n ||
      (process.getuid && original.uid !== BigInt(process.getuid())) ||
      !sameSnapshot(lstatSync(path, { bigint: true }), original)
    ) {
      return fallback;
    }

    const source = await open(path, 'r');
    input = source;
    if (!sameSnapshot(await source.stat({ bigint: true }), original)) return fallback;

    const plan = await planWebmSeekable(
      {
        size: sizeBytes,
        slice(start, end) {
          return {
            async arrayBuffer() {
              const length = end - start;
              if (
                !Number.isSafeInteger(start) ||
                !Number.isSafeInteger(end) ||
                start < 0 ||
                end > sizeBytes ||
                length < 0 ||
                length > READ_WINDOW
              ) {
                throw new Error('invalid_webm_read_window');
              }
              const data = new Uint8Array(length);
              await readExactly(source, data, start);
              return data.buffer;
            },
          };
        },
      },
      durationMs,
    );
    if (!plan) {
      // The parser found an existing index; there is nothing to copy or replace.
      return sameSnapshot(lstatSync(path, { bigint: true }), original)
        ? { sizeBytes, webmPreparation: 'seekable' }
        : fallback;
    }
    if (
      plan.rawSize !== sizeBytes ||
      !Number.isSafeInteger(plan.mediaOffset) ||
      plan.mediaOffset < 0 ||
      plan.mediaOffset >= sizeBytes ||
      !plan.header.byteLength ||
      plan.header.byteLength > MAX_HEADER_BYTES
    ) {
      return fallback;
    }

    const stagedSize = plan.header.byteLength + sizeBytes - plan.mediaOffset;
    if (!Number.isSafeInteger(stagedSize)) return fallback;
    const temp = join(dirname(path), `.sovlium-recording-${randomUUID()}.tmp`);
    output = await open(temp, 'wx', 0o600);
    tempPath = temp;
    tempIdentity = await output.stat({ bigint: true });

    await writeExactly(output, plan.header);
    const copy = Buffer.allocUnsafe(COPY_WINDOW);
    for (let position = plan.mediaOffset; position < sizeBytes;) {
      const window = copy.subarray(0, Math.min(copy.length, sizeBytes - position));
      await readExactly(source, window, position);
      await writeExactly(output, window);
      position += window.byteLength;
    }
    if (process.platform !== 'win32') {
      await output.chmod(Number(original.mode & 0o777n));
    }
    await output.sync();
    const staged = await output.stat({ bigint: true });
    if (
      staged.size !== BigInt(stagedSize) ||
      !sameSnapshot(await source.stat({ bigint: true }), original)
    ) {
      return fallback;
    }

    await source.close();
    input = undefined;
    await output.close();
    output = undefined;
    // Keep the final identity checks and replacement in the same main-process turn.
    // Rename never removes the original first; if replacement fails, keep the original output.
    if (
      !sameSnapshot(lstatSync(path, { bigint: true }), original) ||
      !sameSnapshot(lstatSync(temp, { bigint: true }), staged)
    ) {
      return fallback;
    }
    renameSync(temp, path);
    tempPath = undefined;
    return { sizeBytes: stagedSize, webmPreparation: 'seekable' };
  } catch {
    return fallback;
  } finally {
    await input?.close().catch(() => undefined);
    await output?.close().catch(() => undefined);
    if (tempPath && tempIdentity) {
      try {
        const current = lstatSync(tempPath, { bigint: true });
        if (current.dev === tempIdentity.dev && current.ino === tempIdentity.ino) {
          unlinkSync(tempPath);
        }
      } catch {
        // Cleanup is best effort; never remove the user-selected path here.
      }
    }
  }
}
