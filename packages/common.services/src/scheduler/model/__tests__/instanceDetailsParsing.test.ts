import { describe, expect, it } from 'vitest';
import {
  extractInstanceSlot,
  normalizeEventInstanceDetailsResponse,
  readInstanceIsCancelled,
  readInstanceStartsAt,
} from '../instanceDetailsParsing';

describe('extractInstanceSlot', () => {
  it('читает nested persisted_event_instance', () => {
    expect(
      extractInstanceSlot({
        persisted_event_instance: {
          id: 'inst-1',
          starts_at: '2026-04-21T10:00:00Z',
          ends_at: '2026-04-21T11:00:00Z',
          cancelled_at: null,
        },
      }),
    ).toEqual({
      startsAt: '2026-04-21T10:00:00Z',
      endsAt: '2026-04-21T11:00:00Z',
      instanceId: 'inst-1',
      cancelledAt: null,
    });
  });

  it('читает nested virtual_event_instance', () => {
    expect(
      extractInstanceSlot({
        virtual_event_instance: {
          starts_at: '2026-04-22T10:00:00Z',
          ends_at: '2026-04-22T11:00:00Z',
        },
      }),
    ).toEqual({
      startsAt: '2026-04-22T10:00:00Z',
      endsAt: '2026-04-22T11:00:00Z',
      cancelledAt: null,
    });
  });

  it('читает legacy-плоский ответ', () => {
    expect(
      extractInstanceSlot({
        id: 'legacy-1',
        starts_at: '2026-04-23T10:00:00Z',
        ends_at: '2026-04-23T11:00:00Z',
        cancelled_at: '2026-04-23T09:00:00Z',
      }),
    ).toEqual({
      startsAt: '2026-04-23T10:00:00Z',
      endsAt: '2026-04-23T11:00:00Z',
      instanceId: 'legacy-1',
      cancelledAt: '2026-04-23T09:00:00Z',
    });
  });

  it('возвращает null без starts_at/ends_at', () => {
    expect(extractInstanceSlot({ name: 'без слота' })).toBeNull();
  });

  it('берёт starts_at_override поверх virtual_event_instance', () => {
    expect(
      extractInstanceSlot({
        virtual_event_instance: {
          starts_at: '2026-04-22T10:00:00Z',
          ends_at: '2026-04-22T11:00:00Z',
        },
        persisted_event_instance: {
          id: 'persisted-1',
          starts_at_override: '2026-04-22T12:00:00Z',
          ends_at_override: '2026-04-22T13:00:00Z',
          cancelled_at: null,
        },
      }),
    ).toEqual({
      startsAt: '2026-04-22T12:00:00Z',
      endsAt: '2026-04-22T13:00:00Z',
      instanceId: 'persisted-1',
      cancelledAt: null,
    });
  });
});

describe('normalizeEventInstanceDetailsResponse', () => {
  it('нормализует nested + event', () => {
    expect(
      normalizeEventInstanceDetailsResponse({
        event: { name: 'Алгебра', description: 'Тема' },
        persisted_event_instance: {
          starts_at: '2026-04-21T10:00:00Z',
          ends_at: '2026-04-21T11:00:00Z',
        },
      } as never),
    ).toEqual({
      name: 'Алгебра',
      description: 'Тема',
      seriesName: 'Алгебра',
      seriesDescription: 'Тема',
      nameOverride: null,
      descriptionOverride: null,
      repeating: false,
      repetitionKind: null,
      weeklyBitmaskUtc: null,
      repetitionStartsAt: null,
      repetitionDurationSeconds: null,
      repetitionActivePeriodDays: null,
      starts_at: '2026-04-21T10:00:00Z',
      ends_at: '2026-04-21T11:00:00Z',
    });
  });

  it('подставляет name_override и description_override вместо полей события', () => {
    expect(
      normalizeEventInstanceDetailsResponse({
        kind: 'repeated_persisted',
        event: { name: 'Серия', description: 'Описание серии' },
        instance_index: 2,
        virtual_event_instance: {
          starts_at: '2026-04-22T10:00:00Z',
          ends_at: '2026-04-22T11:00:00Z',
        },
        persisted_event_instance: {
          id: 'persisted-1',
          name_override: 'Только это',
          description_override: 'Свой план',
          starts_at_override: '2026-04-22T12:00:00Z',
          ends_at_override: '2026-04-22T13:00:00Z',
        },
      } as never),
    ).toEqual({
      name: 'Только это',
      description: 'Свой план',
      seriesName: 'Серия',
      seriesDescription: 'Описание серии',
      nameOverride: 'Только это',
      descriptionOverride: 'Свой план',
      repeating: true,
      repetitionKind: null,
      weeklyBitmaskUtc: null,
      repetitionStartsAt: null,
      repetitionDurationSeconds: null,
      repetitionActivePeriodDays: null,
      starts_at: '2026-04-22T12:00:00Z',
      ends_at: '2026-04-22T13:00:00Z',
    });
  });

  it('пустое override не затирает название серии', () => {
    expect(
      normalizeEventInstanceDetailsResponse({
        kind: 'repeated_virtual',
        event: { name: 'Серия', description: null },
        instance_index: 0,
        repetition_mode_id: 'mode-1',
        virtual_event_instance: {
          starts_at: '2026-04-22T10:00:00Z',
          ends_at: '2026-04-22T11:00:00Z',
        },
      } as never),
    ).toMatchObject({
      name: 'Серия',
      description: null,
      seriesName: 'Серия',
      nameOverride: null,
      descriptionOverride: null,
      repeating: true,
    });
  });

  it('читает режим повторения серии', () => {
    expect(
      normalizeEventInstanceDetailsResponse({
        kind: 'repeated_virtual',
        event: { name: 'Серия', description: null },
        instance_index: 1,
        repetition_mode: {
          kind: 'weekly',
          starts_at: '2026-04-02T10:00:00Z',
          duration_seconds: 3600,
          active_period_days: 90,
          weekly_starting_bitmask: 8,
        },
        virtual_event_instance: {
          starts_at: '2026-04-22T10:00:00Z',
          ends_at: '2026-04-22T11:00:00Z',
        },
      } as never),
    ).toMatchObject({
      repetitionKind: 'weekly',
      weeklyBitmaskUtc: 8,
      repetitionStartsAt: '2026-04-02T10:00:00Z',
      repetitionDurationSeconds: 3600,
      repetitionActivePeriodDays: 90,
    });
  });

  it('возвращает undefined для пустого ответа', () => {
    expect(normalizeEventInstanceDetailsResponse(undefined)).toBeUndefined();
    expect(normalizeEventInstanceDetailsResponse({} as never)).toBeUndefined();
  });
});

describe('readInstanceStartsAt', () => {
  it('парсит дату старта', () => {
    const date = readInstanceStartsAt({
      starts_at: '2026-04-21T10:00:00Z',
      ends_at: '2026-04-21T11:00:00Z',
    } as never);

    expect(date?.toISOString()).toBe('2026-04-21T10:00:00.000Z');
  });
});

describe('readInstanceIsCancelled', () => {
  it('читает cancelled_at из слота', () => {
    expect(
      readInstanceIsCancelled({
        persisted_event_instance: {
          starts_at: '2026-04-21T10:00:00Z',
          ends_at: '2026-04-21T11:00:00Z',
          cancelled_at: '2026-04-21T09:00:00Z',
        },
      }),
    ).toBe(true);
  });

  it('читает is_cancelled и status', () => {
    expect(readInstanceIsCancelled({ is_cancelled: true })).toBe(true);
    expect(readInstanceIsCancelled({ status: 'cancelled' })).toBe(true);
    expect(
      readInstanceIsCancelled({
        starts_at: '2026-04-21T10:00:00Z',
        ends_at: '2026-04-21T11:00:00Z',
      }),
    ).toBe(false);
  });
});
