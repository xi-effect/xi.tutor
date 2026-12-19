import { useState } from 'react';
import { useNetworkStatus } from 'common.utils';
import { createFileUploadQueue } from './fileUploadQueue';

export type { RetryRequest } from './fileUploadQueue';

export const useRetryFileQueue = () => {
  const [queue] = useState(createFileUploadQueue);
  const { isOnline } = useNetworkStatus();
  return { ...queue, isOnline };
};
