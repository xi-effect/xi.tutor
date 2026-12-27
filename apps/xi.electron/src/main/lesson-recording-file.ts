import { fstatSync, type BigIntStats, type WriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { finished } from 'node:stream/promises';

/** Успех только после закрытия файлового дескриптора, а не после записи в буфер. */
export async function finishLessonRecordingFile(
  stream: WriteStream,
  path: string,
  expectedBytes: number,
): Promise<BigIntStats | null> {
  const descriptor = (stream as WriteStream & { fd?: number | null }).fd;
  let opened: BigIntStats | null = null;
  try {
    if (typeof descriptor === 'number') opened = fstatSync(descriptor, { bigint: true });
  } catch {
    // Older/failed streams may already have released their descriptor.
  }
  try {
    const closed = finished(stream, { cleanup: true });
    if (!stream.destroyed) stream.end();
    await closed;
    const file = await stat(path, { bigint: true });
    if (opened && (opened.dev !== file.dev || opened.ino !== file.ino)) return null;
    return file.isFile() && file.size > 0n && file.size === BigInt(expectedBytes) ? file : null;
  } catch {
    return null;
  }
}
