export type UnpaidRenewalMockScenario =
  'insufficient_funds' | 'missing_card' | 'none' | 'already_paid' | 'unknown_payment';

export type UnpaidInvoiceStatus = 'cancelled' | 'success' | 'pending';

export type UnpaidInvoiceCard = {
  maskedPan: string;
};

export type UnpaidInvoiceView = {
  paymentId: string;
  plan: 'pro';
  amountRoubles: number | null;
  period: 'month' | 'year' | null;
  attemptedAt: string;
  status: UnpaidInvoiceStatus;
  cancellationReason: string | null;
  /**
   * Карта есть, карты нет, либо платёж её не содержит.
   * `undefined` — способ оплаты неизвестен, кнопка остаётся «Оплатить».
   */
  card: UnpaidInvoiceCard | null | undefined;
};

export type UnpaidRenewalNotice = {
  paymentId: string;
  hasCard: boolean;
};
