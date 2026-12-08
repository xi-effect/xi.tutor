export const UNPAID_INVOICE_MODAL = 'cancelled-automatic-payment';

export const readUnpaidInvoicePaymentId = (search: unknown): string | null => {
  if (!search || typeof search !== 'object') return null;

  const source = search as Record<string, unknown>;
  if (source.modal !== UNPAID_INVOICE_MODAL) return null;

  if (typeof source.payment_id === 'string') return source.payment_id.trim();
  if (typeof source.payment_id === 'number' && Number.isFinite(source.payment_id)) {
    return String(source.payment_id);
  }

  return '';
};

export const withUnpaidInvoiceSearch = <T extends Record<string, unknown>>(
  search: T,
  paymentId: string,
) => ({
  ...search,
  modal: UNPAID_INVOICE_MODAL,
  payment_id: paymentId,
});

/** Убирает только параметры модалки неоплаченного счёта. Остальной поиск сохраняется. */
export const withoutUnpaidInvoiceSearch = <T extends Record<string, unknown>>(search: T): T => {
  if (search.modal !== UNPAID_INVOICE_MODAL) return search;

  const next = { ...search };
  delete next.modal;
  delete next.payment_id;
  return next;
};
