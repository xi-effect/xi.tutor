import type { CSSProperties } from 'react';

/** Как заголовок столбца в журнале оплат. */
export const homeworkHeaderLabelClass = 'text-gray-60 text-m-base font-medium';

/** Как строка `VirtualizedPaymentsTable`: обводка при наведении. */
export const homeworkRowHoverClass = 'group hover:shadow-[0_0_0_1px_var(--xi-gray-30)]';

/** Как мобильная карточка счёта (`TableCard`). */
export const homeworkMobileCardClass =
  'bg-background-surface relative flex min-h-35 flex-col gap-2 rounded-2xl p-5 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)] transition-shadow duration-200 ease-linear hover:shadow-[0px_4px_12px_0px_rgba(0,0,0,0.1)]';

export const fixedColumnStyle = (
  columnId: string,
  size: number,
  flexColumnId: string,
): CSSProperties | undefined =>
  columnId === flexColumnId ? undefined : { width: size, minWidth: size };
