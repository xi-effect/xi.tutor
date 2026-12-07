import { useCallback } from 'react';
import type { SeriesRepetition } from 'features.lesson.change';
import {
  normalizeEventInstanceDetailsResponse,
  useTutorEventInstanceDetails,
  useTutorRepeatedEventInstanceDetails,
} from 'common.services';
import { useAppTimeZone } from 'common.ui';
import { instantToWallClock } from 'common.utils';
import { toSeriesRepetition } from '../utils/seriesRepetition';

export type LessonInstanceKind = 'sole' | 'repeated_virtual' | 'repeated_persisted';

export type UseLessonEditMetadataParams = {
  /** Обычно `open` модалки: детали серии и override нужны только при редактировании. */
  enabled: boolean;
  classroomId?: number;
  instanceKind?: LessonInstanceKind;
  eventInstanceId?: string;
  repetitionModeId?: string;
  instanceIndex?: number | null;
  fallbackTitle: string;
  fallbackDescription?: string;
  fallbackRepetitionKind?: 'daily' | 'weekly' | null;
  fallbackWeeklyBitmask?: number | null;
  /** Момент вхождения: только чтобы перевести дни недели, если старт серии ещё неизвестен. */
  fallbackStartsAt?: string | null;
  /** `repetition_mode.starts_at`, если он уже есть в расписании. */
  fallbackSeriesStartsAt?: string | null;
  fallbackDurationSeconds?: number | null;
  fallbackActivePeriodDays?: number | null;
  /** Время этого занятия, пока у серии нет длительности. */
  fallbackStartTime?: string | null;
  fallbackEndTime?: string | null;
  /** Настенное начало этого вхождения, если детали ещё не пришли. */
  fallbackOccurrenceStart?: Date | null;
};

export type LessonEditMetadata = {
  repeating: boolean;
  loading: boolean;
  error: boolean;
  seriesTitle: string;
  seriesDescription: string;
  instanceTitle: string;
  instanceDescription: string;
  seriesRepetition: SeriesRepetition | null;
  /** Настенное время этого вхождения. */
  occurrenceStart: Date | null;
  occurrenceEnd: Date | null;
  retry: () => void;
};

const isRepeatingKind = (kind?: LessonInstanceKind) =>
  kind === 'repeated_virtual' || kind === 'repeated_persisted';

/**
 * Для повторяющегося занятия читает GET инстанса: name/description события
 * и name_override/description_override. Список расписания отдаёт уже подменённые
 * name/description, поэтому серию и override из него не восстановить.
 */
export function useLessonEditMetadata({
  enabled,
  classroomId,
  instanceKind,
  eventInstanceId,
  repetitionModeId,
  instanceIndex,
  fallbackTitle,
  fallbackDescription = '',
  fallbackRepetitionKind = null,
  fallbackWeeklyBitmask = null,
  fallbackStartsAt = null,
  fallbackSeriesStartsAt = null,
  fallbackDurationSeconds = null,
  fallbackActivePeriodDays = null,
  fallbackStartTime = null,
  fallbackEndTime = null,
  fallbackOccurrenceStart = null,
}: UseLessonEditMetadataParams): LessonEditMetadata {
  const timeZone = useAppTimeZone();
  const repeating = isRepeatingKind(instanceKind);
  const classroom = classroomId ?? 0;
  const repeatedIndex = typeof instanceIndex === 'number' ? instanceIndex : -1;
  const canFetchRepeated =
    enabled &&
    repeating &&
    classroom > 0 &&
    (repetitionModeId?.length ?? 0) > 0 &&
    Number.isInteger(repeatedIndex) &&
    repeatedIndex >= 0;
  const canFetchById =
    enabled &&
    repeating &&
    !canFetchRepeated &&
    classroom > 0 &&
    (eventInstanceId?.length ?? 0) > 0;

  const repeatedQuery = useTutorRepeatedEventInstanceDetails({
    classroomId: classroom,
    repetitionModeId: repetitionModeId ?? '',
    instanceIndex: repeatedIndex,
    enabled: canFetchRepeated,
  });
  const instanceQuery = useTutorEventInstanceDetails({
    classroomId: classroom,
    eventInstanceId: eventInstanceId ?? '',
    enabled: canFetchById,
  });

  const query = canFetchRepeated ? repeatedQuery : instanceQuery;
  const normalized = normalizeEventInstanceDetailsResponse(query.data);
  const missingTarget = repeating && enabled && !canFetchRepeated && !canFetchById;
  const loading =
    repeating &&
    enabled &&
    !missingTarget &&
    (query.isPending || (query.isFetching && query.isError));
  const error =
    repeating &&
    enabled &&
    !loading &&
    (missingTarget || query.isError || (query.isSuccess && normalized == null));

  const retry = useCallback(() => {
    void query.refetch();
  }, [query]);

  const detailsHaveMode = normalized?.repetitionKind != null;
  const seriesStartsAt = detailsHaveMode ? normalized?.repetitionStartsAt : fallbackSeriesStartsAt;
  const seriesRepetition = repeating
    ? toSeriesRepetition({
        kind: normalized?.repetitionKind ?? fallbackRepetitionKind,
        weeklyBitmaskUtc: normalized?.weeklyBitmaskUtc ?? fallbackWeeklyBitmask,
        startsAt: seriesStartsAt ?? fallbackStartsAt,
        seriesStartsAt,
        durationSeconds: detailsHaveMode
          ? normalized?.repetitionDurationSeconds
          : fallbackDurationSeconds,
        activePeriodDays: detailsHaveMode
          ? normalized?.repetitionActivePeriodDays
          : fallbackActivePeriodDays,
        timeZone,
        fallbackStartTime,
        fallbackEndTime,
      })
    : null;

  const occurrenceStart = wallClock(normalized?.starts_at, timeZone) ?? fallbackOccurrenceStart;
  const occurrenceEnd =
    wallClock(normalized?.ends_at, timeZone) ??
    endFromStartAndTime(occurrenceStart, fallbackEndTime);

  if (!repeating) {
    return {
      repeating: false,
      loading: false,
      error: false,
      seriesTitle: fallbackTitle,
      seriesDescription: fallbackDescription,
      instanceTitle: '',
      instanceDescription: '',
      seriesRepetition: null,
      occurrenceStart: null,
      occurrenceEnd: null,
      retry,
    };
  }

  return {
    repeating: true,
    loading,
    error,
    seriesTitle: normalized?.seriesName ?? '',
    seriesDescription: normalized?.seriesDescription ?? '',
    instanceTitle: normalized?.nameOverride ?? '',
    instanceDescription: normalized?.descriptionOverride ?? '',
    seriesRepetition,
    occurrenceStart,
    occurrenceEnd,
    retry,
  };
}

function wallClock(iso: string | null | undefined, timeZone: string): Date | null {
  if (iso == null || iso.length === 0) return null;
  const date = instantToWallClock(iso, timeZone);
  return Number.isFinite(date.getTime()) ? date : null;
}

function endFromStartAndTime(start: Date | null, endTime: string | null): Date | null {
  if (start == null || endTime == null) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(endTime);
  if (match == null) return null;
  const end = new Date(start);
  end.setHours(Number(match[1]), Number(match[2]), 0, 0);
  if (end.getTime() <= start.getTime()) end.setDate(end.getDate() + 1);
  return end;
}
