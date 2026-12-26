import { uploadFileIdRequest } from 'common.services';

export const fileToDataUrl = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('file-read'));
    reader.readAsDataURL(file);
  });

/** Без токена хранилища файл остаётся в документе как data URL — для локальных редакторов. */
export async function persistEditorFile(file: File, token: string): Promise<string> {
  if (!token) {
    return fileToDataUrl(file);
  }
  return uploadFileIdRequest({ file, token });
}

export function isInlineEditorSrc(src: string): boolean {
  return (
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('http://') ||
    src.startsWith('https://')
  );
}

export function downloadEditorSrc(
  src: string,
  fileName: string,
  token: string,
  downloadRemote: () => void,
) {
  if (!src) return;
  if (isInlineEditorSrc(src) || !token) {
    const link = document.createElement('a');
    link.href = src;
    link.download = fileName;
    link.rel = 'noopener';
    link.click();
    return;
  }
  downloadRemote();
}
