import { describe, expect, it } from 'vitest';
import {
  cameraCenteredOnBounds,
  decideInitialBoardCamera,
  DEMO_BOARD_GUIDE_ZOOM,
  GUIDE_CAMERA_SETTLE_MS,
  isUserCameraMove,
} from '../demoBoardGuideCamera';

const ready = { w: 1200, h: 800 };
const framed = { w: 1200, h: 800 };

const decide = (patch: Partial<Parameters<typeof decideInitialBoardCamera>[0]> = {}) =>
  decideInitialBoardCamera({
    viewport: ready,
    hasSavedCamera: false,
    savedRestored: false,
    userMoved: false,
    hasGuide: true,
    pageHasShapes: true,
    framed: { w: 0, h: 0 },
    elapsedMs: 0,
    placed: false,
    ...patch,
  });

describe('cameraCenteredOnBounds', () => {
  it('ставит центр блока в центр экрана на 45%', () => {
    const camera = cameraCenteredOnBounds(
      { x: 100, y: 40, w: 200, h: 80 },
      { w: 900, h: 600 },
      DEMO_BOARD_GUIDE_ZOOM,
    );

    expect(camera.z).toBe(0.45);
    expect(camera.x).toBeCloseTo(-(200 - 900 / (2 * 0.45)));
    expect(camera.y).toBeCloseTo(-(80 - 600 / (2 * 0.45)));
  });
});

describe('decideInitialBoardCamera', () => {
  it('на первом заходе наводит камеру на приветственный блок', () => {
    expect(decide()).toBe('focus-guide');
  });

  it('после сдвига камеры больше не возвращает её на блок', () => {
    expect(decide({ userMoved: true, placed: true, framed })).toBe('keep');
  });

  it('на следующем заходе восстанавливает сохранённую камеру', () => {
    expect(decide({ hasSavedCamera: true, hasGuide: true })).toBe('restore-saved');
  });

  it('не наводит гид поверх уже восстановленной камеры', () => {
    expect(decide({ hasSavedCamera: true, savedRestored: true, placed: true })).toBe('keep');
  });

  it('поправляет кадр, пока холст раскладывается и пользователь ещё не двигал камеру', () => {
    expect(
      decide({
        placed: true,
        framed: { w: 900, h: 700 },
        elapsedMs: 400,
      }),
    ).toBe('focus-guide');
  });

  it('после окна раскладки оставляет камеру на месте', () => {
    expect(
      decide({
        placed: true,
        framed: { w: 900, h: 700 },
        elapsedMs: GUIDE_CAMERA_SETTLE_MS + 1,
      }),
    ).toBe('keep');
  });

  it('ждёт, пока вьюпорт ещё не готов', () => {
    expect(decide({ viewport: { w: 100, h: 100 } })).toBe('wait');
  });
});

describe('isUserCameraMove', () => {
  const from = { typeName: 'camera', x: 0, y: 0, z: 1 };

  it('считает сдвигом только пользовательскую камеру', () => {
    expect(isUserCameraMove('user', [[from, { ...from, x: 40 }]])).toBe(true);
    expect(isUserCameraMove('remote', [[from, { ...from, x: 40 }]])).toBe(false);
    expect(isUserCameraMove('user', [[from, { ...from, x: from.x + 1e-9 }]])).toBe(false);
  });
});
