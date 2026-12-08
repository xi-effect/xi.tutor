import { describe, expect, it } from 'vitest';
import type { NormalizedEventInstanceDetails } from 'common.services';
import { buildLessonCopy } from '../buildLessonCopy';

const details = (
  patch: Partial<NormalizedEventInstanceDetails>,
): NormalizedEventInstanceDetails => ({
  name: 'Серия',
  description: 'Описание серии',
  seriesName: 'Серия',
  seriesDescription: 'Описание серии',
  nameOverride: null,
  descriptionOverride: null,
  repeating: true,
  repetitionKind: 'weekly',
  weeklyBitmaskUtc: null,
  repetitionStartsAt: null,
  repetitionDurationSeconds: null,
  repetitionActivePeriodDays: null,
  starts_at: '2026-12-08T05:00:00Z',
  ends_at: '2026-12-08T06:00:00Z',
  ...patch,
});

describe('buildLessonCopy', () => {
  it('для серии с override показывает оба слоя', () => {
    expect(
      buildLessonCopy(
        details({
          name: 'Описание этого занятия',
          description: 'Свой план',
          nameOverride: 'Описание этого занятия',
          descriptionOverride: 'Свой план',
        }),
        { title: 'Описание этого занятия', description: 'Свой план' },
      ),
    ).toEqual({
      seriesName: 'Серия',
      seriesDescription: 'Описание серии',
      instanceName: 'Описание этого занятия',
      instanceDescription: 'Свой план',
    });
  });

  it('без override не дублирует текст серии', () => {
    expect(buildLessonCopy(details({}), { title: 'Серия', description: 'Описание серии' })).toEqual(
      {
        seriesName: 'Серия',
        seriesDescription: 'Описание серии',
        instanceName: null,
        instanceDescription: null,
      },
    );
  });

  it('разовое занятие показывает один слой', () => {
    expect(
      buildLessonCopy(details({ repeating: false, name: 'Урок', description: 'План' }), {
        title: 'Урок',
        description: 'План',
      }),
    ).toEqual({
      seriesName: null,
      seriesDescription: null,
      instanceName: 'Урок',
      instanceDescription: 'План',
    });
  });

  it('до ответа API показывает текст из списка', () => {
    expect(buildLessonCopy(undefined, { title: 'Тест', description: 'Описание занятий' })).toEqual({
      seriesName: null,
      seriesDescription: null,
      instanceName: 'Тест',
      instanceDescription: 'Описание занятий',
    });
  });
});
