import { expect, it, vi } from 'vitest';
import type { Editor } from '@ibodr/draw';
import { insertImage } from '../pickAndInsertImage';

const mocks = vi.hoisted(() => ({ allowed: vi.fn(), oversized: vi.fn(), error: vi.fn() }));
vi.mock('common.services', () => ({ prepareContentUpload: (file: File) => ({ file }) }));
vi.mock('common.utils', () => ({ beginFileUploadAttempt: () => ({ reject: vi.fn() }) }));
vi.mock('common.subscription', () => ({}));
vi.mock('sonner', () => ({ toast: { error: mocks.error } }));
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('../imageStore', () => ({ getOversizedImageMessage: mocks.oversized }));
vi.mock('../../utils/planUploadLimit', () => ({ assertBoardUploadAllowed: mocks.allowed }));
vi.mock('../../utils/resolveAssetUrl', () => ({}));
vi.mock('../../utils/boardUploadError', () => ({}));
it('отказ по тарифу и превышение размеров изображения завершают вставку без исключения', async () => {
  const file = new File(['abc'], 'a.png', { type: 'image/png' });
  const editor = {} as Editor;
  mocks.allowed.mockReturnValueOnce(false).mockReturnValueOnce(true);
  await expect(insertImage(editor, file, 'token')).resolves.toBeUndefined();
  expect(mocks.oversized).not.toHaveBeenCalled();
  mocks.oversized.mockResolvedValue('oversized');
  await expect(insertImage(editor, file, 'token')).resolves.toBeUndefined();
  expect(mocks.error).toHaveBeenCalledOnce();
});
