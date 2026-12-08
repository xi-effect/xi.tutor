import { describe, expect, it } from 'vitest';
import { squareDrawBox } from '../squareDrawBox';

const defaults = { w: 280, h: 280 };

describe('squareDrawBox', () => {
  it('при протягивании держит квадрат по большей стороне', () => {
    expect(squareDrawBox({ x: 0, y: 0 }, { x: 200, y: 80 }, defaults, 72, 4)).toEqual({
      x: 0,
      y: 0,
      w: 200,
      h: 200,
    });
    expect(squareDrawBox({ x: 200, y: 200 }, { x: 80, y: 160 }, defaults, 72, 4)).toEqual({
      x: 80,
      y: 80,
      w: 120,
      h: 120,
    });
  });

  it('короткое протягивание не схлопывается ниже минимума', () => {
    expect(squareDrawBox({ x: 0, y: 0 }, { x: 20, y: 10 }, defaults, 72, 4)).toEqual({
      x: 0,
      y: 0,
      w: 72,
      h: 72,
    });
  });

  it('клик ставит квадрат размера по умолчанию', () => {
    expect(squareDrawBox({ x: 100, y: 100 }, { x: 101, y: 102 }, defaults, 72, 4)).toEqual({
      x: -40,
      y: -40,
      w: 280,
      h: 280,
    });
  });
});
