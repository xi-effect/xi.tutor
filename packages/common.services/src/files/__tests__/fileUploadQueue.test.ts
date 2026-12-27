import { beforeEach, expect, it, vi } from 'vitest';
import type { DrShapeId } from '@ibodr/draw';
import { createFileUploadQueue, withFileUpload } from '../fileUploadQueue';
import {
  saveUploadedFileId,
  deleteFileFromDB,
  getAllFileKeys,
  getFileFromDB,
} from '../fileStorage';
import { uploadFileIdRequest } from '../uploadFileRequest';

vi.mock('../fileStorage', () => ({
  deleteFileFromDB: vi.fn(),
  saveUploadedFileId: vi.fn(),
  getAllFileKeys: vi.fn(),
  getFileFromDB: vi.fn(),
}));
vi.mock('../uploadFileRequest', () => ({ uploadFileIdRequest: vi.fn() }));

const a = 'shape:a' as DrShapeId;
const b = 'shape:b' as DrShapeId;
const file = new File(['hello'], 'a.txt');
const pending = () => ({
  getState: vi.fn<(id: DrShapeId) => 'pending' | 'uploaded' | 'closed' | undefined>(
    () => 'pending',
  ),
  canUpload: () => true,
  maxBytes: () => 1000,
  onUploaded: vi.fn(),
  onFailed: vi.fn(),
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getAllFileKeys).mockResolvedValue([a]);
  vi.mocked(getFileFromDB).mockResolvedValue({ file, token: 'test' });
  vi.mocked(deleteFileFromDB).mockResolvedValue(undefined);
  vi.mocked(uploadFileIdRequest).mockResolvedValue('server-id');
});

it('недоступная база при открытии доски не отклоняет обработку очереди', async () => {
  vi.mocked(getAllFileKeys).mockRejectedValue(new Error('quota'));
  await createFileUploadQueue().processQueue(pending());
  expect(uploadFileIdRequest).not.toHaveBeenCalled();
});

it('ошибка чтения одного файла не блокирует остальные и не удаляет его', async () => {
  const opts = pending();
  vi.mocked(getAllFileKeys).mockResolvedValue([a, b]);
  vi.mocked(getFileFromDB).mockRejectedValueOnce(new Error('aborted'));
  await createFileUploadQueue().processQueue(opts);
  expect(opts.onFailed).toHaveBeenCalledWith(a);
  expect(deleteFileFromDB).not.toHaveBeenCalledWith(a);
  expect(opts.onUploaded).toHaveBeenCalledWith(b, 'server-id');
});

it('ошибка очистки не вызывает повторную отправку, даже после пересоздания очереди', async () => {
  const opts = pending();
  vi.mocked(deleteFileFromDB).mockRejectedValue(new Error('abort'));
  opts.onUploaded.mockImplementation(() => opts.getState.mockReturnValue('uploaded'));
  await createFileUploadQueue().processQueue(opts);
  await createFileUploadQueue().processQueue(opts);
  expect(uploadFileIdRequest).toHaveBeenCalledOnce();
  expect(opts.onFailed).not.toHaveBeenCalled();
  expect(deleteFileFromDB).toHaveBeenCalledTimes(2);
});

it('два обработчика и первичная загрузка не отправляют файл параллельно', async () => {
  const opts = pending();
  const run = () => createFileUploadQueue().processQueue(opts);
  await withFileUpload(a, run);
  expect(uploadFileIdRequest).not.toHaveBeenCalled();
  await Promise.all([run(), run()]);
  expect(uploadFileIdRequest).toHaveBeenCalledOnce();
});

it('не отправляет файл другой доски, удалённую карточку или файл сверх лимита', async () => {
  const opts = pending();
  const queue = createFileUploadQueue();
  opts.getState.mockReturnValueOnce(undefined);
  await queue.processQueue(opts);
  await queue.processQueue({ ...opts, canUpload: () => false });
  expect(getFileFromDB).toHaveBeenCalledTimes(1);
  vi.mocked(getFileFromDB).mockImplementationOnce(async () => {
    opts.getState.mockReturnValue(undefined);
    return { file, token: 'test' };
  });
  await queue.processQueue(opts);
  expect(uploadFileIdRequest).not.toHaveBeenCalled();
});

it('учитывает лимит повторов и видит новые файлы при непустой очереди', async () => {
  const opts = pending();
  const queue = createFileUploadQueue();
  queue.addToQueue({ shapeId: a, maxRetries: 2, retryCount: 0, token: 'test' });
  vi.mocked(uploadFileIdRequest)
    .mockRejectedValueOnce(new Error('network'))
    .mockRejectedValueOnce(new Error('network'));
  await queue.processQueue(opts);
  expect(deleteFileFromDB).not.toHaveBeenCalled();
  vi.mocked(getAllFileKeys).mockResolvedValue([a, b]);
  await queue.processQueue(opts);
  expect(deleteFileFromDB).toHaveBeenCalledWith(a);
  expect(opts.onUploaded).toHaveBeenCalledWith(b, 'server-id');
  expect(queue.getQueueLength()).toBe(0);
});

it('после закрытия доски восстанавливает результат без второго POST даже при исчерпанной квоте', async () => {
  const opts = pending();
  vi.mocked(uploadFileIdRequest).mockImplementationOnce(async () => {
    opts.getState.mockReturnValue('closed');
    return 'server-id';
  });
  await createFileUploadQueue().processQueue(opts);
  expect(saveUploadedFileId).toHaveBeenCalledWith(a, 'server-id');
  expect(deleteFileFromDB).not.toHaveBeenCalled();
  expect(opts.onUploaded).not.toHaveBeenCalled();
  vi.mocked(getFileFromDB).mockResolvedValue({ fileId: 'server-id' });
  const reopened = pending();
  await createFileUploadQueue().processQueue({ ...reopened, canUpload: () => false });
  expect(reopened.onUploaded).toHaveBeenCalledWith(a, 'server-id');
  expect(uploadFileIdRequest).toHaveBeenCalledOnce();
  expect(deleteFileFromDB).toHaveBeenCalledWith(a);
});
