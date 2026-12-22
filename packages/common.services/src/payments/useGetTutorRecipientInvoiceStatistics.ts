import {
  paymentsApiConfig,
  PaymentsQueryKey,
  type AllTimeRecipientInvoiceStatistics,
} from 'common.api';
import { useFetching } from 'common.config';

export const useGetTutorRecipientInvoiceStatistics = (disabled?: boolean) => {
  const statisticsQuery = useFetching({
    apiConfig: {
      method: paymentsApiConfig[PaymentsQueryKey.TutorRecipientInvoiceStatistics].method,
      getUrl: () => paymentsApiConfig[PaymentsQueryKey.TutorRecipientInvoiceStatistics].getUrl(),
      headers: {
        'Content-Type': 'application/json',
      },
    },
    disabled,
    queryKey: [PaymentsQueryKey.TutorRecipientInvoiceStatistics],
  });

  return {
    ...statisticsQuery,
    data: statisticsQuery.data as AllTimeRecipientInvoiceStatistics | undefined,
  };
};
