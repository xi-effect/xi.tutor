import type { AllTimeRecipientInvoiceStatistics } from 'common.api';

export type AnalyticsNowStats = {
  awaitingPayment: { amount: number; count: number };
  awaitingConfirmation: { amount: number; count: number };
  studentsWithOpenInvoices: number;
};

const parseMoney = (value: string | number | null | undefined) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (!value) return 0;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const parseCount = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

export const mapAllTimeStatistics = (
  statistics: AllTimeRecipientInvoiceStatistics | null | undefined,
): AnalyticsNowStats => {
  const awaitingPayment = statistics?.wf_payment;
  const awaitingConfirmation = statistics?.wf_confirmation;

  return {
    awaitingPayment: {
      amount: parseMoney(awaitingPayment?.total_sum),
      count: parseCount(awaitingPayment?.count),
    },
    awaitingConfirmation: {
      amount: parseMoney(awaitingConfirmation?.total_sum),
      count: parseCount(awaitingConfirmation?.count),
    },
    studentsWithOpenInvoices: parseCount(awaitingPayment?.distinct_student_id_count),
  };
};
