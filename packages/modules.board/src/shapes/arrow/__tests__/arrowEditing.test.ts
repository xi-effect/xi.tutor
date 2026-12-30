import type { DrArrowShape, Editor } from '@ibodr/draw';
import { describe, expect, it, vi } from 'vitest';
import {
  setSelectedArrowHead,
  swapSelectedArrowHeads,
} from '../../../ui/components/popups/Arrows/lineStyle';
import { applyLineShape, getLineShape } from '../arrowLineShape';

const makeArrow = (props: Partial<Record<keyof DrArrowShape['props'], unknown>>) =>
  ({
    id: 'shape:arrow',
    type: 'arrow',
    props: {
      kind: 'arc',
      bend: 0,
      dash: 'solid',
      arrowheadStart: 'none',
      arrowheadEnd: 'arrow',
      start: { x: 0, y: 0 },
      end: { x: 300, y: 400 },
      ...props,
    },
  }) as unknown as DrArrowShape;

function makeEditor(...shapes: DrArrowShape[]) {
  const updateShapes = vi.fn();
  const editor = {
    getSelectedShapes: () => shapes,
    getBindingsFromShape: () => [],
    markHistoryStoppingPoint: vi.fn(),
    updateShapes,
  } as unknown as Editor;
  return { editor, getUpdates: () => updateShapes.mock.calls.flatMap(([updates]) => updates) };
}

describe('форма линии', () => {
  it('определяется видом и изгибом', () => {
    expect(getLineShape({ kind: 'arc', bend: 0 })).toBe('straight');
    expect(getLineShape({ kind: 'arc', bend: -40 })).toBe('curved');
    expect(getLineShape({ kind: 'elbow', bend: 40 })).toBe('elbow');
  });

  it('меняет только маршрут и не трогает стрелки, у которых форма уже такая', () => {
    const { editor, getUpdates } = makeEditor(
      makeArrow({ bend: 40 }),
      makeArrow({ kind: 'elbow' }),
    );
    applyLineShape(editor, 'elbow');
    expect(getUpdates()).toEqual([{ id: 'shape:arrow', type: 'arrow', props: { kind: 'elbow' } }]);
  });

  it('выпрямляет изогнутую линию', () => {
    const { editor, getUpdates } = makeEditor(makeArrow({ bend: 40 }));
    applyLineShape(editor, 'straight');
    expect(getUpdates()[0].props).toEqual({ kind: 'arc', bend: 0 });
  });
});

describe('наконечники', () => {
  it('смена направления переставляет наконечники', () => {
    const { editor, getUpdates } = makeEditor(makeArrow({}));
    swapSelectedArrowHeads(editor);
    expect(getUpdates()[0].props).toEqual({ arrowheadStart: 'arrow', arrowheadEnd: 'none' });
  });

  it('волнистая линия с наконечником становится сплошной', () => {
    const { editor, getUpdates } = makeEditor(makeArrow({ dash: 'wavy', arrowheadEnd: 'none' }));
    setSelectedArrowHead(editor, 'start', 'dot');
    expect(getUpdates()[0].props).toEqual({ arrowheadStart: 'dot', dash: 'solid' });
  });
});
