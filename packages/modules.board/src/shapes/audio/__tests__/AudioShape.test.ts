import { createDrStore, defaultBindingUtils } from '@ibodr/draw';
import { toRichText } from '@ibodr/schema';
import { describe, expect, it } from 'vitest';
import { boardAssetUtils } from '../../../assets/boardAssetUtils';
import { boardStoreShapeUtils } from '../../boardShapeUtils';
import { audioShapeMigrations } from '../audioShapeMigrations';
import {
  AUDIO_SHAPE_HEIGHT,
  TIMECODE_ROW_HEIGHT,
  audioShapeHeightAfterCountChange,
  audioShapeProps,
  computeAudioShapeHeight,
} from '../AudioShape';

describe('audio timecode migrations', () => {
  it('переписывает строковый label, включая пустую строку, без пустого text node', () => {
    const props = {
      timecodes: [
        { id: 'a', time: 0, label: '', visibleToAll: true },
        { id: 'b', time: 1.5, label: 'Hello <b>bold</b> & "quotes"', visibleToAll: false },
        { id: 'c', time: 2, label: toRichText('уже документ'), visibleToAll: true },
      ],
    };
    const migration = audioShapeMigrations.sequence[0];
    if (!('up' in migration)) throw new Error('expected up migration');

    migration.up(props);

    expect(props.timecodes[0].label).toEqual(toRichText(''));
    const emptyLabel = props.timecodes[0].label;
    if (typeof emptyLabel === 'string') throw new Error('expected rich text');
    expect(emptyLabel.content).toEqual([{ type: 'paragraph' }]);
    expect(props.timecodes[1].label).toEqual(toRichText('Hello <b>bold</b> & "quotes"'));
    expect(props.timecodes[2].label).toEqual(toRichText('уже документ'));
  });

  it('прогоняет shape migration со схемы версии 0', () => {
    const store = createDrStore({
      shapeUtils: [...boardStoreShapeUtils],
      bindingUtils: defaultBindingUtils,
      assetUtils: [...boardAssetUtils],
    });
    const current = store.schema.serialize();
    expect(current.schemaVersion).toBe(2);
    expect(current.sequences['com.draw.shape.audio']).toBeGreaterThan(0);

    const migrated = store.schema.migrateStoreSnapshot({
      schema: {
        schemaVersion: 2,
        sequences: { ...current.sequences, 'com.draw.shape.audio': 0 },
      },
      store: {
        'shape:audio1': {
          id: 'shape:audio1',
          typeName: 'shape',
          type: 'audio',
          props: {
            timecodes: [
              { id: 'a', time: 0, label: '', visibleToAll: true },
              { id: 'b', time: 3, label: 'line', visibleToAll: true },
            ],
          },
        },
      },
    } as Parameters<typeof store.schema.migrateStoreSnapshot>[0]);

    expect(migrated.type).toBe('success');
    if (migrated.type !== 'success') return;

    const records = migrated.value as Record<
      string,
      { props: { timecodes: Array<{ label: unknown }> } }
    >;
    const shape = records['shape:audio1'];
    expect(shape.props.timecodes[0].label).toEqual(toRichText(''));
    expect(shape.props.timecodes[1].label).toEqual(toRichText('line'));
  });
});

describe('audio shape height', () => {
  it('сохраняет вытянутую высоту при добавлении и удалении таймкода', () => {
    const stretched = computeAudioShapeHeight(1) + 80;

    expect(audioShapeHeightAfterCountChange(stretched, 1, 2)).toBe(computeAudioShapeHeight(2) + 80);
    expect(audioShapeHeightAfterCountChange(stretched, 1, 0)).toBe(AUDIO_SHAPE_HEIGHT);
    expect(audioShapeHeightAfterCountChange(computeAudioShapeHeight(2), 2, 2)).toBe(
      computeAudioShapeHeight(2),
    );
    expect(TIMECODE_ROW_HEIGHT).toBe(56);
  });
});

describe('audio timecode validators', () => {
  const timecodes = audioShapeProps.timecodes;
  const studentsCanAdd = audioShapeProps.studentsCanAddTimecodes;

  it('принимает DrRichText и отвергает строку', () => {
    const richText = toRichText('Test');
    const valid = timecodes.validate([
      { id: 'test1', time: 10, label: richText, visibleToAll: true },
    ]);

    expect(valid[0].label).toEqual(richText);
    expect(() =>
      timecodes.validate([{ id: 'test2', time: 20, label: 'plain', visibleToAll: true }]),
    ).toThrow();
    expect(() =>
      timecodes.validate([{ id: 'test3', time: 20, label: 123, visibleToAll: true }]),
    ).toThrow();
  });

  it('пустой список таймкодов для null и undefined', () => {
    expect(timecodes.validate(undefined)).toEqual([]);
    expect(timecodes.validate(null)).toEqual([]);
    expect(timecodes.validateUsingKnownGoodVersion([], undefined)).toEqual([]);
  });

  it('studentsCanAddTimecodes остаётся boolean-валидатором', () => {
    expect(studentsCanAdd.validate(undefined)).toBe(false);
    expect(studentsCanAdd.validate(null)).toBe(false);
    expect(studentsCanAdd.validate(true)).toBe(true);
    expect(studentsCanAdd.validate(false)).toBe(false);
    expect(() => studentsCanAdd.validate('yes')).toThrow();
    expect(() => studentsCanAdd.validate(1)).toThrow();
  });
});
