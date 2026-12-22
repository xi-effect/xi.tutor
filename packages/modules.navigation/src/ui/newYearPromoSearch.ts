export const NEW_YEAR_PROMO_MODAL = 'new-year-promo';

export const isNewYearPromoModalSearch = (search: unknown): boolean => {
  if (!search || typeof search !== 'object') return false;
  return (search as Record<string, unknown>).modal === NEW_YEAR_PROMO_MODAL;
};

/** Убирает только параметр модалки новогодних скидок. Остальной поиск сохраняется. */
export const withoutNewYearPromoSearch = <T extends Record<string, unknown>>(search: T): T => {
  if (search.modal !== NEW_YEAR_PROMO_MODAL) return search;

  const next = { ...search };
  delete next.modal;
  return next;
};
