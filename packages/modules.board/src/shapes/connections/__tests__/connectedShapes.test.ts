import type { DrShape } from '@ibodr/draw';
import { describe, expect, it } from 'vitest';
import { useDrawStore } from '../../../store/useDrawStore';
import { getConnectedCloneOverrides, isConnectableShape } from '../boardConnectionPoints';
import { getConnectedShapeChoice } from '../connectedShapeChoices';

const makeShape = (type: string, props: object, extra: object = {}) =>
  ({ id: `shape:${type}`, type, opacity: 1, meta: {}, props, ...extra }) as unknown as DrShape;

const geo = makeShape(
  'xi-geo',
  { geo: 'diamond', w: 320, h: 180, color: 'red', fill: 'semi', size: 'm', borderColor: 'blue' },
  { opacity: 0.5, meta: { lockAspect: true, sourceId: 'x' } },
);

describe('getConnectedShapeChoice', () => {
  it('новая фигура берёт оформление исходной', () => {
    const choice = getConnectedShapeChoice(geo, { type: 'geo', geo: 'cylinder' });
    expect(choice).toMatchObject({
      type: 'shape',
      shape: {
        type: 'xi-geo',
        opacity: 0.5,
        props: { geo: 'cylinder', color: 'red', fill: 'semi', size: 'm', borderColor: 'blue' },
      },
    });
  });

  it('масштаб схемы сохраняется, круг остаётся круглым', () => {
    const choice = getConnectedShapeChoice(geo, { type: 'geo', geo: 'ellipse', lockAspect: true });
    if (choice.type !== 'shape') throw new Error('ожидалась фигура');
    const { w, h } = choice.shape.props as { w: number; h: number };
    expect(w).toBe(h);
    expect(w * h).toBeGreaterThan(320 * 180 * 0.8);
    expect(w * h).toBeLessThan(320 * 180 * 1.2);
    expect(choice.shape.meta).toEqual({ lockAspect: true });
  });

  it('у стикера и текста нет вида фигуры, поэтому берётся последний выбранный', () => {
    const { geoColor, geoBorderColor } = useDrawStore.getState();
    const choice = getConnectedShapeChoice(makeShape('note', { color: 'yellow' }), {
      type: 'geo',
      geo: 'rectangle',
    });
    expect(choice).toMatchObject({
      shape: { props: { color: geoColor, borderColor: geoBorderColor } },
    });
  });
});

describe('копия связанного объекта', () => {
  it('не переносит содержимое карточки и служебные метки', () => {
    expect(getConnectedCloneOverrides(geo)).toEqual({
      meta: { lockAspect: true },
      props: { text: '' },
    });
    const card = makeShape('flip-card', { frontImageAssetId: 'asset:1', isFlipped: true });
    expect(getConnectedCloneOverrides(card).props).toMatchObject({
      frontImageAssetId: null,
      backImageAssetId: null,
      isFlipped: false,
    });
  });

  it('точки есть у элементов схемы, но не у медиа и стрелок', () => {
    for (const type of ['xi-geo', 'xi-polygon', 'note', 'text', 'flip-card']) {
      expect(isConnectableShape(makeShape(type, {}))).toBe(true);
    }
    for (const type of ['image', 'pdf', 'arrow', 'draw', 'frame']) {
      expect(isConnectableShape(makeShape(type, {}))).toBe(false);
    }
  });
});
