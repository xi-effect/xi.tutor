/** Причины отмены ЮKassa: cancellation_details.reason. */
const YOOKASSA_CANCELLATION_REASONS = [
  '3d_secure_failed',
  'call_issuer',
  'canceled_by_merchant',
  'card_expired',
  'country_forbidden',
  'deal_expired',
  'expired_on_capture',
  'expired_on_confirmation',
  'fraud_suspected',
  'general_decline',
  'identification_required',
  'insufficient_funds',
  'internal_timeout',
  'invalid_card_number',
  'invalid_csc',
  'issuer_unavailable',
  'loan_application_expired',
  'loan_declined',
  'loan_declined_by_payer',
  'payment_method_limit_exceeded',
  'payment_method_restricted',
  'permission_revoked',
  'unsupported_mobile_operator',
] as const;

const knownReasons = new Set<string>(YOOKASSA_CANCELLATION_REASONS);

export const cancellationReasonI18nKey = (reason: string | null | undefined) => {
  const code = reason?.trim();
  if (code && knownReasons.has(code)) return `unpaidInvoice.reasons.${code}`;
  return 'unpaidInvoice.reasons.unknown';
};
