import type { TFunction } from 'i18next';
import type { SeriesRepetition } from './buildSavePayload';

const SAME_DAY = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

function labels(t: TFunction, key: 'weekdaysEvery' | 'weekdaysEveryMany'): string[] {
  return String(t(key))
    .split(',')
    .map((label) => label.trim());
}

function joinNames(names: string[], andWord: string): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} ${andWord} ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} ${andWord} ${names[names.length - 1]}`;
}

function everyKey(day: number) {
  if (day === 6) return 'repetitionEveryNeuter';
  if (day === 2 || day === 4 || day === 5) return 'repetitionEveryFeminine';
  return 'repetitionEveryMasculine';
}

function whenPhrase(repetition: SeriesRepetition, t: TFunction): string {
  if (repetition.kind === 'daily') return t('repetitionDaily');

  const days = [...new Set(repetition.weekdays)].sort((a, b) => a - b);
  const isWeekdays = days.length === 5 && days.every((day, index) => day === index);
  if (isWeekdays) return t('repetitionWeekdays');
  if (days.length === 7) return t('repetitionDaily');
  if (days.length === 0) return t('repetitionWeeklyUnknown');

  const andWord = t('repetitionAnd');
  if (days.length === 1) {
    const day = days[0] ?? 0;
    const name = labels(t, 'weekdaysEvery')[day];
    if (name == null || name.length === 0) return t('repetitionWeeklyUnknown');
    return t(everyKey(day), { day: name });
  }

  const names = days
    .map((day) => labels(t, 'weekdaysEveryMany')[day])
    .filter((name): name is string => name != null && name.length > 0);
  if (names.length === 0) return t('repetitionWeeklyUnknown');
  return t('repetitionEveryMany', { days: joinNames(names, andWord) });
}

function formatSeriesDate(date: Date, locale: string, withYear: boolean): string {
  const formatted = date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: withYear ? 'numeric' : undefined,
  });
  return formatted.replace(/\s?г\.$/, '').trim();
}

function periodPhrase(
  repetition: SeriesRepetition,
  t: TFunction,
  locale: string,
  now: Date,
): string {
  const { startsOn, endsOn } = repetition;
  if (startsOn == null || endsOn == null) return '';
  if (!Number.isFinite(startsOn.getTime()) || !Number.isFinite(endsOn.getTime())) return '';

  const withYear =
    startsOn.getFullYear() !== now.getFullYear() || endsOn.getFullYear() !== now.getFullYear();
  const startLabel = formatSeriesDate(startsOn, locale, withYear);
  if (SAME_DAY(startsOn, endsOn)) return t('repetitionFromDate', { date: startLabel });
  return t('repetitionDateRange', {
    start: startLabel,
    end: formatSeriesDate(endsOn, locale, withYear),
  });
}

/** Полная подпись серии: дни, время занятия и срок, если он задан. */
export function formatSeriesRepetition(
  repetition: SeriesRepetition,
  t: TFunction,
  locale: string,
  now: Date = new Date(),
): string {
  const when = whenPhrase(repetition, t);
  const time =
    repetition.startTime != null &&
    repetition.startTime.length > 0 &&
    repetition.endTime != null &&
    repetition.endTime.length > 0
      ? t('repetitionTimeRange', { start: repetition.startTime, end: repetition.endTime })
      : '';
  const period = periodPhrase(repetition, t, locale, now);
  const head = [when, time].filter((part) => part.length > 0).join(' ');
  return period.length > 0 ? `${head}, ${period}` : head;
}

function formatHm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** «Это занятие, 8 декабря, 18:00–19:00». `null`, если дата начала не задана. */
export function formatInstanceSectionLabel(
  startsAt: Date,
  endsAt: Date | null | undefined,
  t: TFunction,
  locale: string,
  now: Date = new Date(),
): string | null {
  if (!Number.isFinite(startsAt.getTime())) return null;

  const end = endsAt != null && Number.isFinite(endsAt.getTime()) ? endsAt : null;
  const withYear =
    startsAt.getFullYear() !== now.getFullYear() ||
    (end != null && end.getFullYear() !== now.getFullYear());
  const date = formatSeriesDate(startsAt, locale, withYear);
  const start = formatHm(startsAt);
  if (end == null) return t('instanceSectionWhenStart', { date, start });

  if (!SAME_DAY(startsAt, end)) {
    return t('instanceSectionWhenSpan', {
      startDate: date,
      start,
      endDate: formatSeriesDate(end, locale, withYear),
      end: formatHm(end),
    });
  }

  return t('instanceSectionWhen', { date, start, end: formatHm(end) });
}
