import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { formatLessonDuration } from '../formatLessonDuration';

const t = ((key: string, options?: { count?: number }) =>
  options?.count != null ? `${key}:${options.count}` : key) as TFunction;

const at = (hours: number, minutes = 0) => new Date(2026, 3, 21, hours, minutes, 0, 0);

describe('formatLessonDuration', () => {
  it('форматирует целый час коротко', () => {
    expect(formatLessonDuration(at(8), at(9), t)).toBe('lesson_duration_hours:1');
  });

  it('форматирует часы и минуты', () => {
    expect(formatLessonDuration(at(8), at(9, 30), t)).toBe(
      'lesson_duration_hours:1 lesson_duration_minutes:30',
    );
  });

  it('форматирует только минуты', () => {
    expect(formatLessonDuration(at(8), at(8, 45), t)).toBe('lesson_duration_minutes:45');
  });

  it('переносит окончание через полночь', () => {
    expect(formatLessonDuration(at(23), at(0, 30), t)).toBe(
      'lesson_duration_hours:1 lesson_duration_minutes:30',
    );
  });

  it('возвращает null для нулевой длительности', () => {
    expect(formatLessonDuration(at(8), at(8), t)).toBeNull();
  });
});
