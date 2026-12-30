import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Editor } from '@ibodr/draw';
import { insertFile } from '../pickAndInsertFile';

const mocks = vi.hoisted(() => ({
  saveFileToDB: vi.fn(),
  saveUploadedFileId: vi.fn(),
  discardQueuedFile: vi.fn(),
  uploadFileIdRequest: vi.fn(),
  addToQueue: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  succeed: vi.fn(),
}));
vi.mock('common.services', () => ({
  ...mocks,
  withFileUpload: (_id: string, run: () => Promise<void>) => run(),
}));
vi.mock('common.subscription', () => ({
  tryStartUpload: () => ({ ok: true }),
  getMaxFileBytes: () => 10000,
}));
vi.mock('common.utils', () => ({
  beginFileUploadAttempt: () => ({ succeed: mocks.succeed, reject: vi.fn() }),
  rejectFileUploadFromError: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../shapes/file/FileShape', () => ({ FILE_SHAPE_WIDTH: 360, FILE_SHAPE_HEIGHT: 80 }));
vi.mock('../../utils', () => ({ resolveShapeCoordinates: () => ({ x: 0, y: 0 }) }));
vi.mock('../../utils/planUploadLimit', () => ({ getPlanSizeLimitMessage: vi.fn() }));
vi.mock('../../utils/boardUploadError', () => ({
  isNonRetryableBoardUploadError: (err: unknown) => err === 413,
  toastBoardUploadError: vi.fn(),
}));

const file = new File(['abc'], 'a.txt', { type: 'text/plain' });
function setup() {
  const editor = {
    isDisposed: false,
    createShapes: vi.fn(),
    getShape: vi.fn().mockReturnValue({}),
    getCurrentPageShapes: () => [],
    getCurrentToolId: () => 'draw',
    getSelectedShapeIds: () => [],
    getInstanceState: () => ({ isToolLocked: false }),
    setCurrentTool: vi.fn(),
    updateInstanceState: vi.fn(),
    setSelectedShapes: vi.fn(),
    zoomToSelection: vi.fn(),
    updateShape: vi.fn(),
    deleteShapes: vi.fn(),
    run: (fn: () => void) => fn(),
  };
  return {
    editor,
    send: () => insertFile(editor as unknown as Editor, file, 'test', mocks.addToQueue),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('navigator', { onLine: true });
  mocks.saveFileToDB.mockResolvedValue(undefined);
  mocks.uploadFileIdRequest.mockResolvedValue('server-id');
});
afterEach(() => vi.unstubAllGlobals());

it.each(['QuotaExceededError', 'AbortError', 'SecurityError'])(
  'при %s отправляет напрямую',
  async (name) => {
    const { editor, send } = setup();
    mocks.saveFileToDB.mockRejectedValue(new DOMException('storage', name));
    await send();
    expect(mocks.uploadFileIdRequest).toHaveBeenCalledWith({ file, token: 'test' });
    expect(editor.updateShape).toHaveBeenCalledWith(
      expect.objectContaining({ props: { src: 'server-id', status: 'uploaded' } }),
    );
    expect(mocks.succeed).toHaveBeenCalledOnce();
    expect(mocks.addToQueue).not.toHaveBeenCalled();
    expect(mocks.discardQueuedFile).not.toHaveBeenCalled();
  },
);

it('без базы и сети показывает ошибку без обещания автоматического повтора', async () => {
  const { editor, send } = setup();
  vi.stubGlobal('navigator', { onLine: false });
  mocks.saveFileToDB.mockRejectedValue(new Error('quota'));
  mocks.uploadFileIdRequest.mockRejectedValue(new Error('offline'));
  await send();
  expect(editor.updateShape).toHaveBeenCalledWith(
    expect.objectContaining({ props: { status: 'error' } }),
  );
  expect(mocks.addToQueue).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledWith(
    'toast.fileUploadError',
    expect.objectContaining({ description: 'toast.fileNotQueued' }),
  );
});

it('без сети оставляет сохранённый файл для повтора', async () => {
  const { editor, send } = setup();
  vi.stubGlobal('navigator', { onLine: false });
  mocks.uploadFileIdRequest.mockRejectedValue(new Error('offline'));
  await send();
  expect(editor.updateShape).toHaveBeenCalledWith(
    expect.objectContaining({ props: { status: 'offline' } }),
  );
  expect(mocks.addToQueue).toHaveBeenCalledOnce();
  expect(mocks.discardQueuedFile).not.toHaveBeenCalled();
});

it('удаление во время сохранения отменяет отправку', async () => {
  const { editor, send } = setup();
  mocks.saveFileToDB.mockImplementation(async () => {
    editor.getShape.mockReturnValue(undefined);
  });
  await send();
  expect(mocks.uploadFileIdRequest).not.toHaveBeenCalled();
  expect(mocks.discardQueuedFile).toHaveBeenCalledOnce();
});

it('после HTTP 413 удаляет карточку и локальную копию без повтора', async () => {
  const { editor, send } = setup();
  mocks.uploadFileIdRequest.mockRejectedValue(413);
  await send();
  expect(editor.deleteShapes).toHaveBeenCalledOnce();
  expect(mocks.discardQueuedFile).toHaveBeenCalledOnce();
  expect(mocks.addToQueue).not.toHaveBeenCalled();
});

it('при закрытии доски во время отправки сохраняет ответ и не обновляет закрытый редактор', async () => {
  const { editor, send } = setup();
  mocks.uploadFileIdRequest.mockImplementationOnce(async () => {
    editor.isDisposed = true;
    return 'server-id';
  });
  await send();
  expect(mocks.saveUploadedFileId).toHaveBeenCalledWith(expect.any(String), 'server-id');
  expect(mocks.discardQueuedFile).not.toHaveBeenCalled();
  expect(editor.updateShape).not.toHaveBeenCalled();
});
