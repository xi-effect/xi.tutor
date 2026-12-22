import type { BrowserRecordingDownload } from './types';

export const partialRecordingKey = (file: BrowserRecordingDownload) => {
  if (file.partialReason === 'storage_full') return 'recordingStorageFull';
  if (file.partialReason === 'memory_limit') return 'recordingMemoryLimit';
  return 'recordingPartialDescription';
};
