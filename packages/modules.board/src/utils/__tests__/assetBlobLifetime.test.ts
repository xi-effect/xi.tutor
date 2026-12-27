import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('common.config', () => ({ getAxiosInstance: vi.fn() }));
vi.mock('common.api', () => ({ getFileUrl: vi.fn() }));
vi.mock('common.services', () => ({ isPublicAssetSrc: () => false }));

const mib = 1024 * 1024;
const heavyImage = () => new Blob([new Uint8Array(3 * mib)], { type: 'image/jpeg' });
const revoke = vi.fn();

describe('board image cache on iPad', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    vi.resetModules();
    vi.stubGlobal('navigator', { userAgent: 'iPad' });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
    revoke.mockClear();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('expires only the original, after the last viewer or export has released it', async () => {
    const { getCachedBlobUrl, rememberBlob, retainBlobUrl } = await import('../resolveAssetUrl');
    const original = rememberBlob('image', heavyImage());
    const preview = rememberBlob('image@@900', heavyImage(), 'preview');
    const releaseOne = retainBlobUrl(original);
    const releaseExport = retainBlobUrl(original);
    releaseOne();
    releaseOne(); // Releases must be idempotent.
    vi.advanceTimersByTime(60_000);
    expect(revoke).not.toHaveBeenCalled();
    releaseExport();
    vi.advanceTimersByTime(24_999);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revoke).toHaveBeenCalledExactlyOnceWith(original);
    expect(getCachedBlobUrl('image')).toBeUndefined();
    expect(getCachedBlobUrl('image@@900')).toBe(preview);
  });

  it('expires released originals under pressure without removing an active original', async () => {
    const { getCachedBlobUrl, rememberBlob, retainBlobUrl } = await import('../resolveAssetUrl');
    const pinned = rememberBlob('visible', heavyImage());
    const releasePinned = retainBlobUrl(pinned);
    for (let i = 0; i < 19; i++) {
      const url = rememberBlob(`image-${i}`, heavyImage());
      retainBlobUrl(url)();
    }
    expect(revoke).not.toHaveBeenCalled(); // Allow URL handoff to consumers.
    vi.advanceTimersByTime(1_000);
    expect(revoke).toHaveBeenCalledTimes(4);
    expect(revoke).not.toHaveBeenCalledWith(pinned);
    expect(getCachedBlobUrl('visible')).toBe(pinned);
    releasePinned();
  });

  it('keeps a recently revisited original warm', async () => {
    const { getCachedBlobUrl, rememberBlob, retainBlobUrl } = await import('../resolveAssetUrl');
    const url = rememberBlob('image', heavyImage());
    retainBlobUrl(url)();
    vi.advanceTimersByTime(24_000);
    expect(getCachedBlobUrl('image')).toBe(url);
    vi.advanceTimersByTime(1_000);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(24_000);
    expect(revoke).toHaveBeenCalledExactlyOnceWith(url);
  });
});
