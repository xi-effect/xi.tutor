import { afterEach, expect, it, vi } from 'vitest';
import type { Editor } from '@ibodr/draw';
import { insertImage } from '../pickAndInsertImage';

import type { FlipCardShape } from '../../shapes/flipCard/FlipCardShape';
import { insertFlipCardImage } from '../../shapes/flipCard/utils/insertFlipCardImage';

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  allowed: vi.fn(),
  oversized: vi.fn(),
  error: vi.fn(),
}));
vi.mock('common.services', () => ({ prepareContentUpload: (file: File) => ({ file }) }));
vi.mock('common.utils', () => ({
  beginFileUploadAttempt: () => ({ reject: vi.fn(), succeed: vi.fn() }),
  rejectFileUploadFromError: vi.fn(),
}));
vi.mock('common.subscription', () => ({ getMaxImageBytes: () => 1000 }));
vi.mock('sonner', () => ({ toast: { error: mocks.error } }));
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('../imageStore', () => ({
  getOversizedImageMessage: mocks.oversized,
  myAssetStore: () => ({ upload: mocks.upload }),
}));
vi.mock('../../utils/planUploadLimit', () => ({ assertBoardUploadAllowed: mocks.allowed }));
vi.mock('../../utils/resolveAssetUrl', () => ({}));
vi.mock('../../utils/boardUploadError', () => ({}));
it('отказ по тарифу и превышение размеров изображения завершают вставку без исключения', async () => {
  const file = new File(['abc'], 'a.png', { type: 'image/png' });
  const editor = {
    isDisposed: false,
    getCurrentToolId: () => 'select',
    getSelectedShapeIds: () => [],
    getInstanceState: () => ({ isToolLocked: false }),
    getShape: () => undefined,
    setSelectedShapes: () => undefined,
    setCurrentTool: () => undefined,
    updateInstanceState: () => undefined,
  } as unknown as Editor;
  mocks.allowed.mockReturnValueOnce(false).mockReturnValueOnce(true);
  await expect(insertImage(editor, file, 'token')).resolves.toBeUndefined();
  expect(mocks.oversized).not.toHaveBeenCalled();
  mocks.oversized.mockResolvedValue('oversized');
  await expect(insertImage(editor, file, 'token')).resolves.toBeUndefined();
  expect(mocks.error).toHaveBeenCalledOnce();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function setupCard() {
  const shape = {
    id: 'shape:card',
    type: 'flip-card',
    typeName: 'shape',
    props: { isFlipped: true, backImageAssetId: 'asset:old' },
  } as FlipCardShape;
  const file = new File(['abc'], 'a.png', { type: 'image/png' });
  const current = { ...shape, props: { ...shape.props } };
  const editor = {
    getShape: vi.fn(() => current),
    run: (fn: () => void) => fn(),
    createAssets: vi.fn(),
    updateShape: vi.fn(({ props }) => Object.assign(current.props, props)),
    store: { allRecords: () => [current], remove: vi.fn() },
  };
  const decode = vi.fn().mockResolvedValue({ width: 10, height: 20, close: vi.fn() });
  vi.stubGlobal('createImageBitmap', decode);
  mocks.allowed.mockReturnValue(true);
  mocks.oversized.mockResolvedValue(null);
  mocks.upload.mockResolvedValue({ src: 'stored-id' });
  const insert = () => insertFlipCardImage(editor as unknown as Editor, file, 'token', shape);
  return { file, current, editor, insert, decode };
}

it('слишком большая картинка на карточке отклоняется до декодирования', async () => {
  const { insert, decode, editor } = setupCard();
  mocks.oversized.mockResolvedValueOnce('oversized');
  await insert();
  expect(decode).not.toHaveBeenCalled();
  expect(editor.createAssets).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledOnce();
});

it('ошибка декодирования на доске и карточке завершается уведомлением', async () => {
  const { file, insert, decode } = setupCard();
  decode.mockRejectedValue(new Error('decode'));
  await insert();
  await insertImage(
    {
      isDisposed: false,
      getCurrentToolId: () => 'select',
      getSelectedShapeIds: () => [],
      getInstanceState: () => ({ isToolLocked: false }),
    } as unknown as Editor,
    file,
    'token',
  );
  expect(mocks.error).toHaveBeenCalledTimes(2);
  expect(mocks.upload).not.toHaveBeenCalled();
});

it('при сбое загрузки карточка сохраняет старое изображение', async () => {
  const { insert, editor } = setupCard();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.upload.mockRejectedValueOnce(new Error('network'));
  await insert();
  expect(editor.createAssets).not.toHaveBeenCalled();
  expect(editor.updateShape).not.toHaveBeenCalled();
  expect(editor.store.remove).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledOnce();
});

it('не перезаписывает картинку, заменённую другим участником', async () => {
  const { insert, current, editor } = setupCard();
  const result = insert();
  current.props.backImageAssetId = 'asset:other' as FlipCardShape['props']['backImageAssetId'];
  await result;
  expect(editor.createAssets).not.toHaveBeenCalled();
  expect(editor.updateShape).not.toHaveBeenCalled();
});

it.each([true, false])(
  'заменяет картинку только на выбранной стороне, общая ссылка %s',
  async (shared) => {
    const { insert, current, editor } = setupCard();
    if (shared) current.props.frontImageAssetId = current.props.backImageAssetId;
    await insert();
    const [asset] = editor.createAssets.mock.calls[0][0];
    expect(asset.props.src).toBe('stored-id');
    expect(current.props.backImageAssetId).toBe(asset.id);
    if (shared) expect(editor.store.remove).not.toHaveBeenCalled();
    else expect(editor.store.remove).toHaveBeenCalledWith(['asset:old']);
  },
);
