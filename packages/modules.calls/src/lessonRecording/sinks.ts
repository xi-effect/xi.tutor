import { getSovliumDesktop } from 'common.platform';
import type { RecordingSink } from './types';

export {
  createBrowserRecordingSink,
  restoreBrowserRecordingDownloads,
} from './browserRecordingStorage';

/** Поток в файл, который главный процесс Electron уже открыл диалогом сохранения. */
export function createElectronRecordingSink(fileId: string, filename: string): RecordingSink {
  const desktop = getSovliumDesktop();
  if (!desktop) {
    throw new Error('conference_unavailable');
  }
  return {
    async write(chunk) {
      if (chunk.size === 0) return;
      const bytes = new Uint8Array(await chunk.arrayBuffer());
      const written = await desktop.recording.write({ fileId, bytes });
      if (!written) throw new Error('sink_error');
    },
    async finalize(durationMs) {
      const closed = await desktop.recording.close({ fileId, durationMs });
      const sizeBytes = closed?.sizeBytes ?? 0;
      if (sizeBytes === 0) throw new Error('sink_error');
      return { sizeBytes, filename: closed?.filename ?? filename, fileId };
    },
    async abort() {
      await desktop.recording.discard({ fileId });
    },
  };
}
