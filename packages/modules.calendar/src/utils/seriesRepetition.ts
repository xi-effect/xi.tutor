import type { SeriesRepetition } from 'features.lesson.change';
import { instantToWallClock } from 'common.utils';
import { bitmaskToWeekdays, bitmaskUtcToLocal } from './bitmaskTimezone';
import { timeToString } from './calendarUtils';

function validInstant(value: string | null | undefined): Date | null {
  if (value == null || value.length === 0) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function scheduleFromMode(input: {
  seriesStartsAt?: string | null;
  durationSeconds?: number | null;
  activePeriodDays?: number | null;
  timeZone?: string;
  fallbackStartTime?: string | null;
  fallbackEndTime?: string | null;
}): Pick<SeriesRepetition, 'startTime' | 'endTime' | 'startsOn' | 'endsOn'> {
  const startInstant = validInstant(input.seriesStartsAt);
  const duration = input.durationSeconds;
  const hasDuration = duration != null && Number.isFinite(duration) && duration > 0;

  let startTime: string | null = null;
  let endTime: string | null = null;
  let startWall: Date | null = null;

  if (startInstant != null && hasDuration) {
    startWall = instantToWallClock(startInstant, input.timeZone);
    const endWall = instantToWallClock(
      new Date(startInstant.getTime() + duration * 1000),
      input.timeZone,
    );
    startTime = timeToString(startWall);
    endTime = timeToString(endWall);
  } else if (
    input.fallbackStartTime != null &&
    input.fallbackStartTime.length > 0 &&
    input.fallbackEndTime != null &&
    input.fallbackEndTime.length > 0
  ) {
    startTime = input.fallbackStartTime;
    endTime = input.fallbackEndTime;
  }

  const period = input.activePeriodDays;
  const hasPeriod = period != null && Number.isFinite(period) && period > 0;
  if (startInstant == null || !hasPeriod) {
    return { startTime, endTime, startsOn: null, endsOn: null };
  }

  const seriesWall = startWall ?? instantToWallClock(startInstant, input.timeZone);
  const startsOn = new Date(seriesWall.getFullYear(), seriesWall.getMonth(), seriesWall.getDate());
  const endsOn = new Date(startsOn);
  endsOn.setDate(endsOn.getDate() + period - 1);
  return { startTime, endTime, startsOn, endsOn };
}

/**
 * Режим серии для подписи в модалке.
 * Битмаска API в UTC; для weekly переводится в дни недели пояса приложения.
 * Время и срок берутся из `repetition_mode`, а не из сдвинутого вхождения.
 */
export function toSeriesRepetition(input: {
  kind?: 'daily' | 'weekly' | null;
  weeklyBitmaskUtc?: number | null;
  /** Момент для перевода битмаски в локальные дни. */
  startsAt?: string | null;
  /** `repetition_mode.starts_at`. От него считаются время и срок серии. */
  seriesStartsAt?: string | null;
  durationSeconds?: number | null;
  activePeriodDays?: number | null;
  timeZone?: string;
  /** Время конкретного занятия, если у серии ещё нет длительности. */
  fallbackStartTime?: string | null;
  fallbackEndTime?: string | null;
}): SeriesRepetition | null {
  if (input.kind !== 'daily' && input.kind !== 'weekly') return null;

  const schedule = scheduleFromMode(input);
  if (input.kind === 'daily') return { kind: 'daily', weekdays: [], ...schedule };

  const startsAt = validInstant(input.startsAt);
  const utcMask = input.weeklyBitmaskUtc;
  const localMask =
    utcMask != null && startsAt != null ? bitmaskUtcToLocal(utcMask, startsAt) : utcMask;

  return {
    kind: 'weekly',
    weekdays: localMask != null ? bitmaskToWeekdays(localMask) : [],
    ...schedule,
  };
}
