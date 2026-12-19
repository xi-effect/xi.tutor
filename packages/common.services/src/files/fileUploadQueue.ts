import type { DrShapeId } from '@ibodr/draw';
import { nanoid } from 'nanoid';
import { getFileUploadErrorKind } from './classifyFileUploadError';
import { uploadFileIdRequest } from './uploadFileRequest';
import { saveUploadedFileId, deleteFileFromDB, getAllFileKeys, getFileFromDB } from './fileStorage';

export type RetryRequest = {
  id: string;
  shapeId: DrShapeId;
  retryCount: number;
  maxRetries: number;
  timestamp: number;
  token: string;
};

type Options = {
  getState: (id: DrShapeId) => 'pending' | 'uploaded' | 'closed' | undefined;
  canUpload: () => boolean;
  maxBytes: () => number;
  onUploaded: (id: DrShapeId, fileId: string) => void;
  onFailed: (id: DrShapeId) => void;
};

// Вставка с панели, перетаскивание и восстановление очереди используют разные
// экземпляры хука. Пока один из них отправляет файл, остальные пропускают его.
const active = new Set<DrShapeId>();

export async function withFileUpload(id: DrShapeId, upload: () => Promise<void>) {
  if (active.has(id)) return;
  active.add(id);
  try {
    await upload();
  } finally {
    active.delete(id);
  }
}

export async function discardQueuedFile(id: DrShapeId) {
  try {
    await deleteFileFromDB(id);
  } catch {
    // При следующем сканировании проверим src карточки перед повторной отправкой.
    console.warn('Не удалось очистить локальную очередь файлов');
  }
}

export function createFileUploadQueue() {
  const queue = new Map<DrShapeId, RetryRequest>();
  const addToQueue = (request: Omit<RetryRequest, 'id' | 'timestamp'>) => {
    queue.set(request.shapeId, { ...request, id: nanoid(), timestamp: Date.now() });
  };

  const processQueue = async ({ getState, canUpload, maxBytes, onUploaded, onFailed }: Options) => {
    // Даже при непустой очереди могут появиться файлы из drag-and-drop.
    const keys = await getAllFileKeys().catch(() => [] as string[]);
    const ids = new Set([...queue.keys(), ...(keys as DrShapeId[])]);
    for (const id of ids) {
      const state = getState(id);
      if (state === 'closed') break;
      if (!state) continue;
      await withFileUpload(id, async () => {
        if (state === 'uploaded') {
          queue.delete(id);
          await discardQueuedFile(id);
          return;
        }

        let stored;
        try {
          stored = await getFileFromDB(id);
        } catch {
          if (getState(id) === 'pending') onFailed(id);
          return;
        }
        if (getState(id) !== 'pending') return;
        if (!stored) {
          queue.delete(id);
          onFailed(id);
          return;
        }
        if ('fileId' in stored) {
          queue.delete(id);
          onUploaded(id, stored.fileId);
          await discardQueuedFile(id);
          return;
        }
        if (!canUpload()) return;
        if (!queue.has(id)) {
          addToQueue({ shapeId: id, retryCount: 0, maxRetries: 5, token: stored.token });
        }
        const req = queue.get(id)!;
        let fileId: string;
        try {
          fileId = await uploadFileIdRequest({ file: stored.file, token: stored.token });
        } catch (error) {
          const kind = getFileUploadErrorKind(error, {
            fileSize: stored.file.size,
            maxBytes: maxBytes(),
          });
          req.retryCount++;
          if (
            kind === 'tooLarge' ||
            kind === 'unsupported' ||
            kind === 'storage' ||
            req.retryCount >= req.maxRetries
          ) {
            queue.delete(id);
            await discardQueuedFile(id);
          }
          if (getState(id) === 'pending') onFailed(id);
          return;
        }
        queue.delete(id);
        const current = getState(id);
        if (current === 'closed') {
          await saveUploadedFileId(id, fileId);
          return;
        }
        if (current === 'pending') onUploaded(id, fileId);
        await discardQueuedFile(id);
      });
    }
  };

  return {
    addToQueue,
    processQueue,
    clearQueue: () => queue.clear(),
    getQueueLength: () => queue.size,
    removeFromQueue: (id: string) => {
      for (const req of queue.values()) {
        if (req.id === id) queue.delete(req.shapeId);
      }
    },
  };
}
