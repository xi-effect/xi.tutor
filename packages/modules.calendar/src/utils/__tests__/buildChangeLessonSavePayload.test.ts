import { describe, expect, it } from 'vitest';
import { buildChangeLessonSavePayload } from 'features.lesson.change';

const initial = {
  title: 'Серия',
  description: 'План серии',
  instanceTitle: '',
  instanceDescription: '',
};

describe('buildChangeLessonSavePayload', () => {
  it('для разового занятия всегда обновляет событие и не шлёт override', () => {
    expect(
      buildChangeLessonSavePayload(false, initial, {
        ...initial,
        title: 'Новое имя',
        description: '  ',
      }),
    ).toEqual({
      title: 'Новое имя',
      description: '',
    });
  });

  it('для серии не трогает событие, если изменилось только это занятие', () => {
    expect(
      buildChangeLessonSavePayload(true, initial, {
        ...initial,
        instanceTitle: 'Только четверг',
        instanceDescription: 'Свой план',
      }),
    ).toEqual({
      title: 'Серия',
      description: 'План серии',
      updateSeries: false,
      instanceMetadata: {
        name_override: 'Только четверг',
        description_override: 'Свой план',
      },
    });
  });

  it('пустое поле инстанса сбрасывает override в null', () => {
    expect(
      buildChangeLessonSavePayload(
        true,
        {
          ...initial,
          instanceTitle: 'Только четверг',
          instanceDescription: 'Свой план',
        },
        {
          ...initial,
          instanceTitle: '   ',
          instanceDescription: '',
        },
      ),
    ).toEqual({
      title: 'Серия',
      description: 'План серии',
      updateSeries: false,
      instanceMetadata: {
        name_override: null,
        description_override: null,
      },
    });
  });

  it('шлёт только изменившееся поле override', () => {
    expect(
      buildChangeLessonSavePayload(
        true,
        { ...initial, instanceTitle: 'Только четверг' },
        { ...initial, instanceTitle: 'Только четверг', instanceDescription: 'Новый план' },
      ),
    ).toEqual({
      title: 'Серия',
      description: 'План серии',
      updateSeries: false,
      instanceMetadata: {
        description_override: 'Новый план',
      },
    });
  });

  it('обновляет серию и инстанс независимо', () => {
    expect(
      buildChangeLessonSavePayload(true, initial, {
        title: 'Новая серия',
        description: '',
        instanceTitle: 'Одно занятие',
        instanceDescription: '',
      }),
    ).toEqual({
      title: 'Новая серия',
      description: '',
      updateSeries: true,
      instanceMetadata: {
        name_override: 'Одно занятие',
      },
    });
  });
});
