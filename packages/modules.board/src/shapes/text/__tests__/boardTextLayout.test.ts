import { describe, expect, it } from 'vitest';
import { fixedTextBox, undoFixedTextSlack, FIXED_TEXT_LINE_SLACK_PX } from '../boardTextLayout';

describe('одинаковый перенос текста на разных экранах', () => {
  it('после растягивания за край запас не накапливается', () => {
    const authored = 200;
    const dragged = (authored + FIXED_TEXT_LINE_SLACK_PX) * 1.5;
    expect(undoFixedTextSlack(dragged, 1.5)).toBe(300);
  });

  it('жест без изменения ширины оставляет прежний размер', () => {
    expect(undoFixedTextSlack(200 + FIXED_TEXT_LINE_SLACK_PX, 1)).toBe(200);
    expect(undoFixedTextSlack(200 + FIXED_TEXT_LINE_SLACK_PX, -1)).toBe(200);
  });

  it('фиксированная строка шире измерения, автовысота берётся из повторного замера', () => {
    expect(fixedTextBox({ width: 200, height: 48 }, 24)).toEqual({
      width: 200 + FIXED_TEXT_LINE_SLACK_PX,
      height: 24,
    });
  });

  it('если повторный замер не удался, высота остаётся прежней', () => {
    expect(fixedTextBox({ width: 200, height: 48 }, 0)).toEqual({
      width: 200 + FIXED_TEXT_LINE_SLACK_PX,
      height: 48,
    });
  });
});
