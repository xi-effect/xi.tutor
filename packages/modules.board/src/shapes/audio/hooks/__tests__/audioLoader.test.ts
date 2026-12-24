import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioLoader, shouldReportAudioError } from '../audioLoader';
import { CachedAssetError } from '../../../../utils/resolveAssetUrl';

const mocks = vi.hoisted(() => ({ get: vi.fn(), refresh: vi.fn(), unregister: vi.fn() }));
vi.mock('common.api', () => ({ getFileUrl: (id: string) => '/files/' + id }));
vi.mock('common.config', () => ({
  getAxiosInstance: async () => ({ get: mocks.get }),
  queryClient: {},
}));
vi.mock('common.services', () => ({
  isPublicAssetSrc: () => false,
  fetchFreshContentToken: mocks.refresh,
}));
vi.mock('../../../../utils/tokenRegistry', () => ({
  getRegisteredTokens: () => [],
  unregisterToken: mocks.unregister,
}));

const active = () => false;
const failure = (status: number) =>
  Object.assign(new Error('HTTP ' + status), { response: { status } });
const success = { status: 200, data: new Blob(['ok'], { type: 'audio/mpeg' }) };

describe('аудио на доске', () => {
  beforeEach(() => vi.resetAllMocks());

  it('не передаёт токен внешнему хосту, старый адрес хранилища заменяет на id', async () => {
    const external = 'https://example.org/song.mp3';
    await expect(createAudioLoader(external, 'doc').load('old', active)).resolves.toBe(external);
    expect(mocks.get).not.toHaveBeenCalled();
    const legacy = 'https://example.org/storage-service/v2/files/file-7/';
    mocks.get.mockResolvedValueOnce(success);
    await createAudioLoader(legacy, 'doc').load('old', active);
    expect(mocks.get.mock.calls[0][0]).toBe('/files/file-7');
  });

  it('после 403 повторяет GET с новым токеном текущей доски', async () => {
    mocks.get.mockRejectedValueOnce(failure(403)).mockResolvedValueOnce(success);
    mocks.refresh.mockResolvedValue('new');
    const loader = createAudioLoader('file-1', 'doc');
    await expect(loader.load('old', active)).resolves.toMatch(/^blob:/);
    expect(mocks.refresh).toHaveBeenCalledWith({}, { rejectedToken: 'old', ydocId: 'doc' });
    expect(mocks.unregister).toHaveBeenCalledWith('old');
    expect(mocks.get.mock.calls.map(([, config]) => config.headers['x-content-token'])).toEqual([
      'old',
      'new',
    ]);
  });

  it('повторный 403 и изменение токена из React Query не запускают цикл', async () => {
    mocks.get.mockRejectedValue(failure(403));
    mocks.refresh.mockResolvedValue('new');
    const loader = createAudioLoader('file-2', 'doc');
    await expect(loader.load('old', active)).rejects.toThrow('HTTP 403');
    const cached = await loader.load('new', active).catch((e) => e);
    expect(cached).toBeInstanceOf(CachedAssetError);
    expect(shouldReportAudioError(cached)).toBe(false);
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('кнопка повтора обходит отрицательный кэш, обычный рендер его уважает', async () => {
    mocks.get.mockRejectedValueOnce(failure(503)).mockResolvedValueOnce(success);
    const loader = createAudioLoader('file-3', 'doc');
    await expect(loader.load('old', active)).rejects.toThrow('HTTP 503');
    await expect(loader.load('old', active)).rejects.toBeInstanceOf(CachedAssetError);
    expect(mocks.refresh).not.toHaveBeenCalled();
    loader.retry();
    await expect(loader.load('old', active)).resolves.toMatch(/^blob:/);
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it('не продолжает загрузку после размонтирования во время refresh', async () => {
    let cancelled = false;
    mocks.get.mockRejectedValueOnce(failure(403));
    mocks.refresh.mockImplementation(async () => {
      cancelled = true;
      return 'new';
    });
    const loader = createAudioLoader('file-4', 'doc');
    await expect(loader.load('old', () => cancelled)).resolves.toBeNull();
    expect(mocks.get).toHaveBeenCalledOnce();
  });

  it('не начинает refresh после отмены и не дублирует отчёт об общей ошибке', async () => {
    const error = failure(403);
    mocks.get.mockRejectedValue(error);
    const loader = createAudioLoader('file-5', 'doc');
    await expect(loader.load('old', () => true)).resolves.toBeNull();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(shouldReportAudioError(error)).toBe(true);
    expect(shouldReportAudioError(error)).toBe(false);
  });

  it('после отмены восстанавливает доступ по кэшированному 403 без повтора старого токена', async () => {
    mocks.get.mockRejectedValueOnce(failure(403)).mockResolvedValueOnce(success);
    mocks.refresh.mockResolvedValue('fresh');
    const loader = createAudioLoader('file-remount', 'doc');
    await expect(loader.load('old', () => true)).resolves.toBeNull();
    await expect(loader.load('old', active)).resolves.toMatch(/^blob:/);
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.get.mock.calls.map(([, config]) => config.headers['x-content-token'])).toEqual([
      'old',
      'fresh',
    ]);
  });

  it('не отправляет старый токен повторно при отсутствии замены', async () => {
    mocks.get.mockRejectedValue(failure(403));
    mocks.refresh.mockResolvedValue('old');
    const loader = createAudioLoader('file-6', 'doc');
    await expect(loader.load('old', active)).rejects.toThrow('HTTP 403');
    expect(mocks.get).toHaveBeenCalledOnce();
  });
});
