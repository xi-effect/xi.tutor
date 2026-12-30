import { evaluateUpload, type UploadKind } from 'common.subscription';
import { isFileNameTooLong } from 'common.services';
import type { PersonalAttachment } from './types';

/** Как у загрузки файлов в материалах. */
export const PERSONAL_ATTACHMENT_MAX_COUNT = 10;

export type PersonalFileRejectReason =
  'count' | 'empty' | 'name' | 'size' | 'storage' | 'imageUpgrade';

export const uploadKindOf = (file: Pick<File, 'type'>): UploadKind =>
  file.type.toLowerCase().startsWith('image/') ? 'image' : 'other';

export const getAttachmentRejectReason = (
  file: File,
  currentCount: number,
): PersonalFileRejectReason | null => {
  if (currentCount >= PERSONAL_ATTACHMENT_MAX_COUNT) {
    return 'count';
  }
  if (file.size <= 0) {
    return 'empty';
  }
  if (isFileNameTooLong(file.name)) {
    return 'name';
  }

  const result = evaluateUpload(file, uploadKindOf(file));
  if (!result.ok) {
    return result.reason;
  }
  return null;
};

export const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
        return;
      }
      reject(new Error('empty-file-reader-result'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('file-reader'));
    reader.readAsDataURL(file);
  });

export const attachmentFromFile = async (file: File, id: string): Promise<PersonalAttachment> => ({
  id,
  name: file.name,
  mime: file.type || 'application/octet-stream',
  size: file.size,
  dataUrl: await readFileAsDataUrl(file),
});

export const isImageAttachment = (file: Pick<PersonalAttachment, 'mime' | 'dataUrl'>): boolean =>
  file.mime.toLowerCase().startsWith('image/') || file.dataUrl.startsWith('data:image/');
