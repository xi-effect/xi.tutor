import {
  createShapePropsMigrationIds,
  createShapePropsMigrationSequence,
  toRichText,
} from '@ibodr/schema';

export const audioShapeVersions = createShapePropsMigrationIds('audio', {
  RichTextTimecodeLabels: 1,
});

/**
 * Старые таймкоды хранили label строкой. Миграция переписывает props на месте,
 * потому что валидатор T.object возвращает исходный объект и не подставляет
 * результат вложенного validate.
 *
 * down нет намеренно: уже выпущенные клиенты ждут string и не смогут прочитать
 * DrRichText. Так же сделан переход note/text на rich text в @ibodr/schema.
 */
export const audioShapeMigrations = createShapePropsMigrationSequence({
  sequence: [
    {
      id: audioShapeVersions.RichTextTimecodeLabels,
      up: (props: { timecodes?: Array<{ label?: unknown }> }) => {
        if (!Array.isArray(props.timecodes)) return;

        for (const timecode of props.timecodes) {
          if (timecode && typeof timecode.label === 'string') {
            timecode.label = toRichText(timecode.label);
          }
        }
      },
    },
  ],
});
