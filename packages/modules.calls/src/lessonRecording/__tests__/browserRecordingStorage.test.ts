import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createBrowserRecordingSink,
  restoreBrowserRecordingDownloads,
} from '../browserRecordingStorage';

const { repair, prepare } = vi.hoisted(() => ({ repair: vi.fn(), prepare: vi.fn() }));
vi.mock('../webmDuration', () => ({ withWebmDuration: repair, prepareWebmDownload: prepare }));

type Failure = 'quota' | 'close' | 'truncated' | null;
let failedWrite: string | null;
let failure: Failure;
let supportsExclusive: boolean;

class TestFile {
  readonly kind = 'file';
  blob = new Blob();
  writerActive = false;

  constructor(readonly name: string) {}

  async getFile() {
    return new File([this.blob], this.name);
  }

  async createWritable(options?: { mode?: 'exclusive' }) {
    const exclusive = supportsExclusive && options?.mode === 'exclusive';
    if (exclusive && this.writerActive)
      throw new DOMException('in use', 'NoModificationAllowedError');
    if (exclusive) this.writerActive = true;
    const chunks: BlobPart[] = [];
    let rolledBack = false;
    return {
      write: async (data: Blob | string) => {
        if (this.name === failedWrite && failure === 'quota') {
          rolledBack = true;
          throw new DOMException('disk full', 'QuotaExceededError');
        }
        chunks.push(data);
      },
      close: async () => {
        if (exclusive) this.writerActive = false;
        if (this.name === failedWrite && (failure === 'close' || rolledBack)) {
          throw new DOMException('write failed', 'QuotaExceededError');
        }
        const blob = new Blob(chunks);
        this.blob = this.name === failedWrite && failure === 'truncated' ? blob.slice(0, 1) : blob;
      },
      abort: async () => {
        if (exclusive) this.writerActive = false;
        chunks.length = 0;
      },
    };
  }
}

class TestDirectory {
  readonly kind = 'directory';
  readonly children = new Map<string, TestDirectory | TestFile>();

  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    if (!this.children.has(name) && options?.create) {
      this.children.set(name, new TestDirectory());
    }
    const existing = this.children.get(name);
    if (!existing || existing.kind !== 'directory')
      throw new DOMException('missing directory', 'NotFoundError');
    return existing;
  }

  async getFileHandle(name: string, options?: { create?: boolean }) {
    if (!this.children.has(name) && options?.create) {
      this.children.set(name, new TestFile(name));
    }
    const existing = this.children.get(name);
    if (!existing || existing.kind !== 'file')
      throw new DOMException('missing file', 'NotFoundError');
    return existing;
  }

  async *entries() {
    yield* this.children.entries();
  }

  async removeEntry(name: string) {
    this.children.delete(name);
  }
}

const hour = 60 * 60_000;
const ownerId = 'account/42';
let root: TestDirectory;

async function files() {
  const parent = await root.getDirectoryHandle('sovlium-lesson-recordings');
  return parent.getDirectoryHandle(`account-${encodeURIComponent(ownerId)}`);
}

async function stop() {
  const sink = await createBrowserRecordingSink('lesson.webm', ownerId);
  await sink.write(new Blob(['raw']));
  return (await sink.finalize(500)).download!;
}

beforeEach(() => {
  vi.useFakeTimers();
  failedWrite = null;
  failure = null;
  supportsExclusive = true;
  root = new TestDirectory();
  repair.mockReset().mockImplementation(async (blob: Blob) => blob);
  prepare.mockReset().mockImplementation(async (blob: Blob) => ({ blob }));
  vi.stubGlobal('navigator', { storage: { getDirectory: async () => root } });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('browser lesson recording storage', () => {
  it('only restores finalized files for the owning account, independent of disposed handles', async () => {
    const active = await createBrowserRecordingSink('unfinished.webm', ownerId);
    await active.write(new Blob(['part']));
    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);

    const original = await stop();
    expect(original.storage).toBe('opfs');
    original.dispose();
    const [restored] = await restoreBrowserRecordingDownloads(ownerId);
    expect(restored).toMatchObject({
      id: original.id,
      filename: 'lesson.webm',
      expiresAt: original.expiresAt,
    });
    expect(await restoreBrowserRecordingDownloads('different')).toEqual([]);

    await active.abort();
    expect((await files()).children.size).toBe(1);
  });

  it('keeps disk storage beyond UI expiry to avoid unlinking an active large download', async () => {
    const original = await stop();
    vi.setSystemTime(original.expiresAt);
    expect(() => original.download()).toThrow('recording_unavailable');
    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);
    expect((await files()).children.has(original.id)).toBe(true);

    vi.setSystemTime(original.expiresAt + 23 * hour);
    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);
    expect((await files()).children.has(original.id)).toBe(false);
  });

  async function downloaded(descriptor: Awaited<ReturnType<typeof stop>>): Promise<string> {
    const anchor = { style: {}, click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('document', { createElement: () => anchor, body: { append: vi.fn() } });
    vi.stubGlobal('window', {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
    let text = Promise.resolve('');
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      if (blob instanceof Blob) text = blob.text();
      return 'blob:recording-test';
    });
    try {
      descriptor.download();
      return await text;
    } finally {
      createUrl.mockRestore();
    }
  }

  const indexedFixture = () => {
    prepare.mockResolvedValue({
      blob: new Blob(['indexaw'], { type: 'video/webm' }),
      plan: {
        version: 1,
        rawSize: 3,
        mediaOffset: 1,
        header: Uint8Array.from([105, 110, 100, 101, 120]),
      },
    });
  };

  it('restores bytes from the persisted index and media slice without scanning or storing a second video', async () => {
    indexedFixture();
    const result = await stop();
    const directory = await (await files()).getDirectoryHandle(result.id);
    expect(await (await (await directory.getFileHandle('raw')).getFile()).text()).toBe('raw');
    expect(directory.children.has('prepared')).toBe(false);
    expect(directory.children.has('webm-index.v1')).toBe(true);
    for (let reload = 0; reload < 2; reload++) {
      const [restored] = await restoreBrowserRecordingDownloads(ownerId);
      expect(restored.id).toBe(result.id);
      expect(await downloaded(restored)).toBe('indexaw');
    }
    expect(prepare.mock.calls.map(([, duration]) => duration)).toEqual([500]);
    expect(repair).not.toHaveBeenCalled();
  });

  it.each(['missing', 'corrupt', 'legacy', 'quota'] as const)(
    'offers raw immediately without rescanning when the index is %s',
    async (scenario) => {
      indexedFixture();
      if (scenario === 'quota') {
        failedWrite = 'webm-index.v1';
        failure = 'quota';
      }
      const result = await stop();
      const directory = await (await files()).getDirectoryHandle(result.id);
      if (scenario === 'missing') await directory.removeEntry('webm-index.v1');
      if (scenario === 'corrupt') {
        const handle = await directory.getFileHandle('webm-index.v1');
        const damaged = new Uint8Array(await handle.blob.arrayBuffer());
        damaged[damaged.length - 1] ^= 0xff; // same file length and original size
        handle.blob = new Blob([damaged]);
      }
      if (scenario === 'legacy') {
        const handle = await directory.getFileHandle('ready.json');
        handle.blob = new Blob([
          JSON.stringify({
            filename: result.filename,
            sizeBytes: 3,
            source: 'raw',
            expiresAt: result.expiresAt,
            durationMs: 500,
          }),
        ]);
      }
      const [restored] = await restoreBrowserRecordingDownloads(ownerId);
      expect(restored.id).toBe(result.id);
      if (scenario === 'quota') expect(await downloaded(result)).toBe('indexaw');
      expect(await downloaded(restored)).toBe('raw');
      expect(prepare).toHaveBeenCalledOnce();
      expect(repair).not.toHaveBeenCalled();
    },
  );

  it('still offers raw bytes if repairing duration fails', async () => {
    prepare.mockRejectedValue(new Error('unsupported WebM'));
    expect((await stop()).storage).toBe('opfs');
    const [restored] = await restoreBrowserRecordingDownloads(ownerId);
    expect(await downloaded(restored)).toBe('raw');
  });

  it('falls back to a tab-only offer when a ready manifest cannot be committed', async () => {
    failedWrite = 'ready.json';
    failure = 'quota';
    const original = await stop();
    expect(original.storage).toBe('memory');
    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);
  });

  it('falls back to memory when OPFS is unavailable', async () => {
    vi.stubGlobal('navigator', {
      storage: { getDirectory: async () => Promise.reject(new Error('OPFS unsupported')) },
    });
    const descriptor = await stop();
    expect(descriptor.storage).toBe('memory');
    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);
  });

  it('does not revoke the URL at disposition after a late download click', async () => {
    const anchor = { style: {}, click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('document', { createElement: () => anchor, body: { append: vi.fn() } });
    vi.stubGlobal('window', {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL');

    const descriptor = await stop();
    vi.setSystemTime(descriptor.expiresAt - 1000);
    descriptor.download();
    descriptor.dispose();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(anchor.click).toHaveBeenCalledOnce();
    expect(revoke).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(hour - 60_000);
    expect(revoke).toHaveBeenCalledOnce();
  });

  it('removes an empty file after stopping and failing to close', async () => {
    failedWrite = 'raw';
    failure = 'close';
    const sink = await createBrowserRecordingSink('lesson.webm', ownerId);
    await expect(sink.finalize(500)).rejects.toThrow('sink_error');
    expect((await files()).children.size).toBe(0);
  });

  it('reports a recoverable partial on quota and removes the rolled-back OPFS directory', async () => {
    const sink = await createBrowserRecordingSink('lesson.webm', ownerId);
    await sink.write(new Blob(['start']));
    failedWrite = 'raw';
    failure = 'quota';
    await expect(sink.write(new Blob(['chunk']))).rejects.toThrow('disk full');
    const result = await sink.finalizePartial!(15_000);
    expect(result.sizeBytes).toBe(10);
    expect(result.download).toMatchObject({
      storage: 'memory',
      partial: true,
      partialReason: 'storage_full',
    });
    expect(prepare).not.toHaveBeenCalled();
    expect(repair).not.toHaveBeenCalled();
    expect((await files()).children.size).toBe(0);
  });

  it('marks a committed nonempty size mismatch and keeps it recoverable', async () => {
    failedWrite = 'raw';
    failure = 'truncated';
    const original = await stop();
    expect(original).toMatchObject({
      storage: 'opfs',
      partial: true,
      partialReason: 'write_error',
    });
    expect((await restoreBrowserRecordingDownloads(ownerId))[0]).toMatchObject({
      id: original.id,
      partial: true,
    });
    expect(prepare).not.toHaveBeenCalled();
    expect(repair).not.toHaveBeenCalled();
  });

  it('prunes abandoned directories without Web Locks but not active writers', async () => {
    const active = await createBrowserRecordingSink('unfinished.webm', ownerId);
    await active.write(new Blob(['part']));
    const root = await files();
    const [activeId] = root.children.keys();
    const abandonedId = `${Date.now()}-11111111-1111-1111-1111-111111111111`;
    const abandoned = await root.getDirectoryHandle(abandonedId, { create: true });
    await abandoned.getFileHandle('writer.lock', { create: true });
    vi.setSystemTime(Date.now() + 25 * hour);

    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);
    expect(root.children.has(activeId)).toBe(true);
    expect(root.children.has(abandonedId)).toBe(false);
    await active.abort();
  });

  it('does not pretend a browser ignoring exclusive mode has a reliable exclusion lock', async () => {
    supportsExclusive = false;
    const active = await createBrowserRecordingSink('unfinished.webm', ownerId);
    await active.write(new Blob(['part']));
    vi.setSystemTime(Date.now() + 25 * hour);
    expect(await restoreBrowserRecordingDownloads(ownerId)).toEqual([]);
    expect((await files()).children.size).toBe(1);
    await active.abort();
  });

  it('caps the in-memory fallback and offers the prior chunks as partial', async () => {
    vi.stubGlobal('navigator', {});
    const sink = await createBrowserRecordingSink('lesson.webm', ownerId);
    expect(sink.volatile).toBe(true);
    await sink.write(new Blob(['part']));
    const large = new Blob();
    Object.defineProperty(large, 'size', { value: 128 * 1024 * 1024 });
    await expect(sink.write(large)).rejects.toThrow('memory limit');
    const result = await sink.finalizePartial!(15_000);
    expect(result.sizeBytes).toBe(4);
    expect(result.download).toMatchObject({
      storage: 'memory',
      partial: true,
      partialReason: 'memory_limit',
    });
  });
});
