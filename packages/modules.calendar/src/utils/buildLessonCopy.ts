import type { NormalizedEventInstanceDetails } from 'common.services';

export type LessonCopyView = {
  /** Название серии. `null` у разового занятия. */
  seriesName: string | null;
  seriesDescription: string | null;
  /** Название этого вхождения, если оно отличается от серии. У разового — единственное название. */
  instanceName: string | null;
  instanceDescription: string | null;
};

const clean = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
};

/**
 * Серия и конкретное занятие.
 * В списке расписания имя уже подменено override, поэтому оба слоя берутся из GET инстанса.
 * Если у вхождения нет своего текста, показываем только серию — повторять её второй раз незачем.
 */
export function buildLessonCopy(
  details: NormalizedEventInstanceDetails | undefined,
  fallback: { title: string; description?: string | null },
): LessonCopyView {
  if (details == null || !details.repeating) {
    const instanceName = clean(details?.name) ?? clean(fallback.title);
    const instanceDescription = clean(details?.description) ?? clean(fallback.description);
    return {
      seriesName: null,
      seriesDescription: null,
      instanceName,
      instanceDescription:
        instanceDescription != null && instanceDescription !== instanceName
          ? instanceDescription
          : null,
    };
  }

  const seriesName = clean(details.seriesName);
  const seriesDescription = clean(details.seriesDescription);
  const instanceNameRaw = clean(details.nameOverride);
  const instanceDescriptionRaw = clean(details.descriptionOverride);

  return {
    seriesName,
    seriesDescription,
    instanceName:
      instanceNameRaw != null && instanceNameRaw !== seriesName ? instanceNameRaw : null,
    instanceDescription:
      instanceDescriptionRaw != null && instanceDescriptionRaw !== seriesDescription
        ? instanceDescriptionRaw
        : null,
  };
}
