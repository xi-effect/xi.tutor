import { Editor, DrShapeId } from '@ibodr/draw';
import { toast } from 'sonner';
import {
  discardQueuedFile,
  withFileUpload,
  saveFileToDB,
  saveUploadedFileId,
  uploadFileIdRequest,
  type RetryRequest,
} from 'common.services';
import { nanoid } from 'nanoid';
import { FileShape } from '../shapes/file';
import { FILE_SHAPE_HEIGHT, FILE_SHAPE_WIDTH } from '../shapes/file/FileShape';
import { ALLOWED_FILE_MIME_TYPES } from '../constants/mimeTypes';
import { resolveShapeCoordinates } from '../utils';
import { runWithoutHistory } from '../utils/runWithoutHistory';
import { isNonRetryableBoardUploadError, toastBoardUploadError } from '../utils/boardUploadError';
import { tryStartUpload } from 'common.subscription';
import { getMaxFileBytes } from 'common.subscription';
import { getPlanSizeLimitMessage } from '../utils/planUploadLimit';
import { beginBoardInsert, cancelBoardInsert, completeBoardInsert } from '../tools';
import {
  beginFileUploadAttempt,
  rejectFileUploadFromError,
  rejectFileUploadFromEvaluation,
  trackBoardObjectsLimitReached,
  trackUploadEvaluationLimit,
} from 'common.utils';
import i18n from 'i18next';

const MAX_FILE_SHAPES = 20;
export const FILE_ACCEPT = Array.from(ALLOWED_FILE_MIME_TYPES).join(',');

export async function insertFile(
  editor: Editor,
  file: File,
  token: string,
  addToQueue: (request: Omit<RetryRequest, 'id' | 'timestamp'>) => void,
) {
  const insertOpId = beginBoardInsert(editor);
  const attempt = beginFileUploadAttempt('board', file);
  const validationError = validateFile(editor, file, attempt);

  if (validationError) {
    if (validationError.title) {
      toast.error(validationError.title, {
        description: validationError.description,
        duration: 5000,
      });
    }
    cancelBoardInsert(editor, insertOpId);
    return;
  }

  const shapeId = `shape:${nanoid()}` as DrShapeId;
  const coordinates = resolveShapeCoordinates(editor, FILE_SHAPE_WIDTH, FILE_SHAPE_HEIGHT);

  editor.createShapes<FileShape>([
    {
      id: shapeId,
      type: 'file',
      x: coordinates.x,
      y: coordinates.y,
      props: {
        src: '',
        fileName: file.name,
        w: FILE_SHAPE_WIDTH,
        h: FILE_SHAPE_HEIGHT,
        fileSize: file.size,
        status: 'loading',
      },
    },
  ]);

  if (!editor.getShape(shapeId)) {
    attempt.reject('unknown');
    cancelBoardInsert(editor, insertOpId);
    return;
  }

  completeBoardInsert(editor, shapeId, insertOpId);
  Promise.resolve().then(() => {
    if (!editor.isDisposed && editor.getShape(shapeId))
      editor.zoomToSelection({ animation: { duration: 200 } });
  });

  await withFileUpload(shapeId, async () => {
    const saved = await saveFileToDB(shapeId, { file, token }).then(
      () => true,
      () => false,
    );
    if (editor.isDisposed) {
      attempt.reject('unknown');
      return;
    }
    if (!editor.getShape(shapeId)) {
      attempt.reject('unknown');
      if (saved) await discardQueuedFile(shapeId);
      return;
    }

    let fileId: string;
    try {
      fileId = await uploadFileIdRequest({ file, token });
    } catch (err) {
      rejectFileUploadFromError(attempt, err, {
        fileSize: file.size,
        maxBytes: getMaxFileBytes(),
      });
      if (editor.isDisposed) return;
      if (!editor.getShape(shapeId)) {
        if (saved) await discardQueuedFile(shapeId);
        return;
      }
      const isOffline = !navigator.onLine;

      if (isNonRetryableBoardUploadError(err, file, getMaxFileBytes())) {
        runWithoutHistory(editor, () => {
          editor.deleteShapes([shapeId]);
        });
        if (saved) await discardQueuedFile(shapeId);
        toastBoardUploadError(err, file, getMaxFileBytes(), {
          sizeDescKey: 'toast.fileSizeDesc',
          failedTitleKey: 'toast.fileUploadError',
          failedDescKey: 'toast.fileUploadFailed',
        });
        return;
      }

      runWithoutHistory(editor, () => {
        editor.updateShape<FileShape>({
          id: shapeId,
          type: 'file',
          props: {
            status: isOffline && saved ? 'offline' : 'error',
          },
        });
      });

      if (saved) {
        addToQueue({
          shapeId,
          retryCount: 0,
          maxRetries: 5,
          token,
        });
      }

      if (!saved) {
        toast.error(i18n.t('toast.fileUploadError', { ns: 'board' }), {
          description: i18n.t('toast.fileNotQueued', { ns: 'board' }),
          duration: 5000,
        });
      } else if (isOffline) {
        toast.error(i18n.t('toast.fileUploadError', { ns: 'board' }), {
          description: i18n.t('toast.offlineUpload', { ns: 'board' }),
          duration: 5000,
        });
      } else {
        toastBoardUploadError(err, file, getMaxFileBytes(), {
          sizeDescKey: 'toast.fileSizeDesc',
          failedTitleKey: 'toast.fileUploadError',
          failedDescKey: 'toast.fileUploadFailed',
        });
      }
      return;
    }

    attempt.succeed();
    if (editor.isDisposed) {
      await saveUploadedFileId(shapeId, fileId);
      return;
    }
    if (editor.getShape(shapeId)) {
      runWithoutHistory(editor, () => {
        editor.updateShape<FileShape>({
          id: shapeId,
          type: 'file',
          props: { src: fileId, status: 'uploaded' },
        });
      });
      toast.success(i18n.t('toast.fileUploadSuccess', { ns: 'board' }), { duration: 5000 });
    }
    if (saved) await discardQueuedFile(shapeId);
  });
}

function validateFile(
  editor: Editor,
  file: File,
  attempt: ReturnType<typeof beginFileUploadAttempt>,
) {
  if (!ALLOWED_FILE_MIME_TYPES.has(file.type)) {
    attempt.reject('unsupported_type');
    return {
      title: i18n.t('toast.unsupportedFormat', { ns: 'board' }),
      description: i18n.t('toast.fileFormatDesc', { ns: 'board' }),
    };
  }

  const evaluation = tryStartUpload(file, 'other');
  if (!evaluation.ok) {
    trackUploadEvaluationLimit(evaluation, file, 'board');
    rejectFileUploadFromEvaluation(attempt, evaluation);
    if (evaluation.reason === 'storage') {
      return { title: '', description: '' };
    }
    return {
      title: i18n.t('toast.fileTooLarge', { ns: 'board' }),
      description: getPlanSizeLimitMessage('other'),
    };
  }

  const count = editor.getCurrentPageShapes().filter((s) => s.type === 'file').length;

  if (count >= MAX_FILE_SHAPES) {
    trackBoardObjectsLimitReached('file');
    attempt.reject('unknown');
    return {
      title: i18n.t('toast.fileLimitTitle', { ns: 'board' }),
      description: i18n.t('toast.fileLimitDesc', { ns: 'board', max: MAX_FILE_SHAPES }),
    };
  }

  return null;
}
