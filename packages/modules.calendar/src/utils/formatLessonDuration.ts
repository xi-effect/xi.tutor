import type { TFunction } from 'i18next';

/** Короткая длительность слота: «1 ч», «45 м», «1 ч 30 м». */
export function formatLessonDuration(start: Date, end: Date, t: TFunction): string | null {
  let ms = end.getTime() - start.getTime();
  if (!Number.isFinite(ms)) return null;
  // Конец на следующих сутках, если часы конца раньше часов начала в тот же календарный день.
  if (ms < 0 && ms > -24 * 60 * 60 * 1000) {
    ms += 24 * 60 * 60 * 1000;
  }

  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes <= 0) return null;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];

  if (hours > 0) parts.push(t('lesson_duration_hours', { count: hours }));
  if (minutes > 0) parts.push(t('lesson_duration_minutes', { count: minutes }));

  return parts.join(' ');
}
