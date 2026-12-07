/** Как повторяется серия. `weekdays`: 0 = понедельник … 6 = воскресенье, в поясе приложения. */
export type SeriesRepetition = {
  kind: 'daily' | 'weekly';
  weekdays: number[];
  /** Настенное время начала занятия серии, `HH:mm`. */
  startTime: string | null;
  /** Настенное время окончания занятия серии, `HH:mm`. */
  endTime: string | null;
  /** Первый день серии. Локальные компоненты — гражданская дата в поясе приложения. */
  startsOn: Date | null;
  /** Последний день серии включительно. `null`, если серия без даты окончания. */
  endsOn: Date | null;
};

export type ChangeLessonFieldSnapshot = {
  title: string;
  description: string;
  instanceTitle: string;
  instanceDescription: string;
};

/** Тело PUT meta: только изменившиеся поля. `null` сбрасывает override. */
export type RepeatedInstanceMetadataPatch = {
  name_override?: string | null;
  description_override?: string | null;
};

export type ChangeLessonSavePayload = {
  title: string;
  description: string;
  /**
   * `false` — название и описание серии не менялись, PATCH события не нужен.
   * У разового занятия поля нет: событие обновляем как раньше.
   */
  updateSeries?: boolean;
  /** Нет поля — PUT meta не вызываем. */
  instanceMetadata?: RepeatedInstanceMetadataPatch;
};

const trimmed = (value: string) => value.trim();

const emptyToNull = (value: string): string | null => {
  const text = trimmed(value);
  return text.length > 0 ? text : null;
};

export function buildChangeLessonSavePayload(
  repeating: boolean,
  initial: ChangeLessonFieldSnapshot,
  next: ChangeLessonFieldSnapshot,
): ChangeLessonSavePayload {
  const title = trimmed(next.title);
  const description = trimmed(next.description);
  const updateSeries =
    !repeating || title !== trimmed(initial.title) || description !== trimmed(initial.description);

  const payload: ChangeLessonSavePayload = {
    title,
    description,
    ...(repeating ? { updateSeries } : {}),
  };

  if (!repeating) return payload;

  const instanceMetadata: RepeatedInstanceMetadataPatch = {};
  const nextName = emptyToNull(next.instanceTitle);
  const initialName = emptyToNull(initial.instanceTitle);
  if (nextName !== initialName) instanceMetadata.name_override = nextName;

  const nextDescription = emptyToNull(next.instanceDescription);
  const initialDescription = emptyToNull(initial.instanceDescription);
  if (nextDescription !== initialDescription) {
    instanceMetadata.description_override = nextDescription;
  }

  if (
    instanceMetadata.name_override !== undefined ||
    instanceMetadata.description_override !== undefined
  ) {
    payload.instanceMetadata = instanceMetadata;
  }

  return payload;
}
