import type { Editor, DrAssetId } from '@ibodr/draw';
import { toast } from 'sonner';
import { nanoid } from 'nanoid';
import { getOversizedImageMessage, myAssetStore } from '../../../features/imageStore';
import i18n from 'i18next';
import { assertBoardUploadAllowed } from '../../../utils/planUploadLimit';
import { collectReferencedAssetIds } from '../../../utils/boardAssetHygiene';
import type { FlipCardShape } from '../FlipCardShape';
import { getMaxImageBytes } from 'common.subscription';
import { beginFileUploadAttempt, rejectFileUploadFromError } from 'common.utils';

export async function insertFlipCardImage(
  editor: Editor,
  file: File,
  token: string,
  shape: FlipCardShape,
) {
  if (!file.size) {
    toast.error(i18n.t('toast.fileEmpty', { ns: 'board' }));
    beginFileUploadAttempt('board', file).reject('unknown');
    return;
  }

  const attempt = beginFileUploadAttempt('board', file);

  if (!assertBoardUploadAllowed(file, 'image', attempt)) {
    return;
  }

  const oversized = await getOversizedImageMessage(file);
  if (oversized) {
    attempt.reject('unknown');
    toast.error(i18n.t('toast.imageUploadFailed', { ns: 'board' }), { description: oversized });
    return;
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    attempt.reject('upload_error');
    toast.error(i18n.t('toast.imageOpenError', { ns: 'board' }));
    return;
  }
  const { width: w, height: h } = bitmap;
  bitmap.close();

  const side = shape.props.isFlipped ? 'backImageAssetId' : 'frontImageAssetId';
  const previous = shape.props[side];
  const asset = {
    id: `asset:${nanoid()}` as DrAssetId,
    type: 'image' as const,
    typeName: 'asset' as const,
    props: { src: '', w, h, mimeType: file.type, name: file.name, isAnimated: false },
    meta: {},
  };
  try {
    const { src } = await myAssetStore(token).upload(asset, file);
    asset.props.src = src;
  } catch (err) {
    console.error('Flip card image upload failed:', err);
    rejectFileUploadFromError(attempt, err, {
      fileSize: file.size,
      maxBytes: getMaxImageBytes(),
    });
    toast.error(i18n.t('toast.imageUploadError', { ns: 'board' }));
    return;
  }
  attempt.succeed();

  // Не затираем правки другого участника, сделанные во время загрузки.
  if (editor.isDisposed) return;
  const current = editor.getShape<FlipCardShape>(shape.id);
  if (current?.type !== 'flip-card' || current.props[side] !== previous) return;

  editor.run(() => {
    editor.createAssets([asset]);
    editor.updateShape<FlipCardShape>({
      id: shape.id,
      type: 'flip-card',
      props: { [side]: asset.id },
    });
    if (previous && !collectReferencedAssetIds(editor.store.allRecords()).has(previous)) {
      editor.store.remove([previous]);
    }
  });
}
