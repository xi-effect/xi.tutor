import { T, DrBaseShape, type DrRichText } from '@ibodr/draw';
import { richTextValidator } from '@ibodr/schema';

export const AUDIO_SHAPE_WIDTH = 392;
export const AUDIO_SHAPE_HEIGHT = 80;
export const AUDIO_MIN_WIDTH = 392;
/** Минимальная высота одной строки таймкода. Сверх неё свободная высота карточки делится поровну. */
export const TIMECODE_ROW_HEIGHT = 56;

export type AudioTimecode = {
  id: string;
  time: number;
  label: DrRichText;
  visibleToAll: boolean;
  /** Таймкод создан учеником — ему разрешено редактировать описание и удалять */
  createdByStudent?: boolean;
};

export type AudioShapeProps = {
  src: string;
  fileName: string;
  fileSize: number;
  duration: number;
  w: number;
  h: number;
  syncPlayback: boolean;
  /** Разрешить ученикам добавлять таймкоды (без настроек видимости, всегда видны всем) */
  studentsCanAddTimecodes: boolean;
  /** Показывать новые таймкоды репетитора сразу всем (по умолчанию true) */
  timecodesVisibleByDefault: boolean;
  /** Разрешить ученикам управлять воспроизведением (play/pause, перемотка) */
  studentsCanControlPlayback: boolean;
  timecodes: AudioTimecode[];
};

export type AudioShape = DrBaseShape<'audio', AudioShapeProps>;

declare module '@ibodr/draw' {
  export interface DrGlobalShapePropsMap {
    audio: AudioShapeProps;
  }
}

const timecodeValidator = T.object({
  id: T.string,
  time: T.number,
  label: richTextValidator,
  visibleToAll: T.boolean,
  createdByStudent: T.boolean.optional(),
});

const timecodesValidator = {
  validate(value: unknown): AudioTimecode[] {
    if (value === undefined || value === null) return [];
    return T.arrayOf(timecodeValidator).validate(value);
  },
  validateUsingKnownGoodVersion(_knownGood: AudioTimecode[], value: unknown): AudioTimecode[] {
    if (value === undefined || value === null) return [];
    return T.arrayOf(timecodeValidator).validate(value);
  },
};

const studentsCanAddTimecodesValidator = {
  validate(value: unknown): boolean {
    if (value === undefined || value === null) return false;
    return T.boolean.validate(value);
  },
  validateUsingKnownGoodVersion(_knownGood: boolean, value: unknown): boolean {
    if (value === undefined || value === null) return false;
    return T.boolean.validate(value);
  },
};

export const audioShapeProps = {
  src: T.string,
  fileName: T.string,
  fileSize: T.number,
  duration: T.number,
  w: T.number,
  h: T.number,
  syncPlayback: T.boolean,
  studentsCanAddTimecodes: studentsCanAddTimecodesValidator,
  timecodesVisibleByDefault: {
    validate(value: unknown): boolean {
      if (value === undefined || value === null) return true;
      return T.boolean.validate(value);
    },
    validateUsingKnownGoodVersion(_knownGood: boolean, value: unknown): boolean {
      if (value === undefined || value === null) return true;
      return T.boolean.validate(value);
    },
  },
  studentsCanControlPlayback: T.boolean.optional(),
  timecodes: timecodesValidator,
};

/** Количество таймкодов, видимых ученикам */
export function getVisibleTimecodesCount(timecodes: AudioTimecode[]): number {
  return timecodes.filter((t) => t.visibleToAll).length;
}

export function computeAudioShapeHeight(timecodeCount: number): number {
  return AUDIO_SHAPE_HEIGHT + timecodeCount * TIMECODE_ROW_HEIGHT;
}

/**
 * Сохраняет запас высоты, который пользователь вытянул вручную,
 * когда число таймкодов меняется.
 */
export function audioShapeHeightAfterCountChange(
  currentHeight: number,
  previousCount: number,
  nextCount: number,
): number {
  if (nextCount <= 0) return AUDIO_SHAPE_HEIGHT;
  const extra = Math.max(0, currentHeight - computeAudioShapeHeight(previousCount));
  return computeAudioShapeHeight(nextCount) + extra;
}
