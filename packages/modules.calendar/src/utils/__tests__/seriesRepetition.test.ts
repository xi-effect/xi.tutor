import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import {
  formatInstanceSectionLabel,
  formatSeriesRepetition,
} from '../../../../features.lesson.change/src/model/formatSeriesRepetition';
import type { SeriesRepetition } from '../../../../features.lesson.change/src/model/buildSavePayload';
import { toSeriesRepetition } from '../seriesRepetition';

const emptySchedule = {
  startTime: null,
  endTime: null,
  startsOn: null,
  endsOn: null,
};

const ru: Record<string, string> = {
  repetitionDaily: 'Каждый день',
  repetitionWeekdays: 'По будням',
  repetitionWeeklyUnknown: 'Каждую неделю',
  repetitionEveryMasculine: 'Каждый {{day}}',
  repetitionEveryFeminine: 'Каждую {{day}}',
  repetitionEveryNeuter: 'Каждое {{day}}',
  repetitionEveryMany: 'По {{days}}',
  repetitionAnd: 'и',
  repetitionTimeRange: 'с {{start}} по {{end}}',
  repetitionDateRange: 'с {{start}} по {{end}}',
  repetitionFromDate: 'с {{date}}',
  instanceSectionWhen: 'Это занятие, {{date}}, {{start}}–{{end}}',
  instanceSectionWhenStart: 'Это занятие, {{date}}, {{start}}',
  instanceSectionWhenSpan: 'Это занятие, {{startDate}}, {{start}} – {{endDate}}, {{end}}',
  weekdaysEvery: 'понедельник,вторник,среду,четверг,пятницу,субботу,воскресенье',
  weekdaysEveryMany: 'понедельникам,вторникам,средам,четвергам,пятницам,субботам,воскресеньям',
};

const t = ((key: string, options?: Record<string, string>) => {
  const template = ru[key] ?? key;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => options?.[name] ?? '');
}) as unknown as TFunction;

describe('toSeriesRepetition', () => {
  it('ежедневная серия не требует дней', () => {
    expect(toSeriesRepetition({ kind: 'daily', weeklyBitmaskUtc: 8 })).toEqual({
      kind: 'daily',
      weekdays: [],
      ...emptySchedule,
    });
  });

  it('без даты начала отдаёт дни битмаски как есть', () => {
    expect(toSeriesRepetition({ kind: 'weekly', weeklyBitmaskUtc: 0b0001000 })).toEqual({
      kind: 'weekly',
      weekdays: [3],
      ...emptySchedule,
    });
  });

  it('без режима повторения ничего не возвращает', () => {
    expect(toSeriesRepetition({ kind: null })).toBeNull();
  });

  it('время и срок считаются от старта серии, а не от времени вхождения', () => {
    const result = toSeriesRepetition({
      kind: 'daily',
      startsAt: '2026-04-22T09:00:00Z',
      seriesStartsAt: '2026-04-02T07:00:00Z',
      durationSeconds: 5400,
      activePeriodDays: 10,
      timeZone: 'Europe/Moscow',
      fallbackStartTime: '12:00',
      fallbackEndTime: '13:00',
    });

    expect(result).toMatchObject({
      kind: 'daily',
      weekdays: [],
      startTime: '10:00',
      endTime: '11:30',
    });
    expect(result?.startsOn?.getFullYear()).toBe(2026);
    expect(result?.startsOn?.getMonth()).toBe(3);
    expect(result?.startsOn?.getDate()).toBe(2);
    expect(result?.endsOn?.getDate()).toBe(11);
  });

  it('без длительности серии показывает время этого занятия', () => {
    expect(
      toSeriesRepetition({
        kind: 'weekly',
        weeklyBitmaskUtc: 0b0001010,
        fallbackStartTime: '18:00',
        fallbackEndTime: '19:00',
      }),
    ).toEqual({
      kind: 'weekly',
      weekdays: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      startsOn: null,
      endsOn: null,
    });
  });
});

describe('formatSeriesRepetition', () => {
  const now = new Date(2026, 6, 1);

  it('описывает дни, время и срок серии', () => {
    const repetition: SeriesRepetition = {
      kind: 'weekly',
      weekdays: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      startsOn: new Date(2026, 3, 2),
      endsOn: new Date(2026, 5, 30),
    };

    expect(formatSeriesRepetition(repetition, t, 'ru-RU', now)).toBe(
      'По вторникам и четвергам с 18:00 по 19:00, с 2 апреля по 30 июня',
    );
  });

  it('согласует «каждый» с одним днём', () => {
    const wednesday: SeriesRepetition = {
      kind: 'weekly',
      weekdays: [2],
      startTime: '10:00',
      endTime: '11:00',
      startsOn: null,
      endsOn: null,
    };
    expect(formatSeriesRepetition(wednesday, t, 'ru-RU', now)).toBe(
      'Каждую среду с 10:00 по 11:00',
    );
  });

  it('для одного дня серии пишет одну дату', () => {
    const repetition: SeriesRepetition = {
      kind: 'daily',
      weekdays: [],
      startTime: '09:00',
      endTime: '10:00',
      startsOn: new Date(2026, 3, 2),
      endsOn: new Date(2026, 3, 2),
    };
    expect(formatSeriesRepetition(repetition, t, 'ru-RU', now)).toBe(
      'Каждый день с 09:00 по 10:00, с 2 апреля',
    );
  });
});

describe('formatInstanceSectionLabel', () => {
  const now = new Date(2026, 6, 1);

  it('после запятой пишет дату и время этого занятия', () => {
    expect(
      formatInstanceSectionLabel(
        new Date(2026, 11, 8, 18, 0),
        new Date(2026, 11, 8, 19, 0),
        t,
        'ru-RU',
        now,
      ),
    ).toBe('Это занятие, 8 декабря, 18:00–19:00');
  });

  it('если занятие переходит на следующий день, пишет обе даты', () => {
    expect(
      formatInstanceSectionLabel(
        new Date(2026, 11, 8, 23, 0),
        new Date(2026, 11, 9, 0, 30),
        t,
        'ru-RU',
        now,
      ),
    ).toBe('Это занятие, 8 декабря, 23:00 – 9 декабря, 00:30');
  });
});
