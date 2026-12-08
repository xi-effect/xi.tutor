import { useCurrentUser } from 'common.services';
import { activeUnpaidRenewalMockScenario, unpaidRenewalNoticeForScenario } from './mock';
import type { UnpaidRenewalNotice } from './types';

/** Плашка только у репетитора и только пока включён dev-мок. В production всегда `null`. */
export const useUnpaidRenewalNotice = (): UnpaidRenewalNotice | null => {
  const { data: user } = useCurrentUser();
  if (user?.default_layout !== 'tutor') return null;
  return unpaidRenewalNoticeForScenario(activeUnpaidRenewalMockScenario());
};
