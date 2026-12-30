import type { DrShapePartial, Editor } from '@ibodr/draw';
import type { TGeoShape } from '../../types';
import type { XiGeoShape } from './type';

export type GeoTypeOption = {
  geo: TGeoShape;
  /** Квадрат и окружность: те же контуры, но с равными сторонами. */
  lockAspect?: boolean;
};

const isXiGeo = (shape: { type: string }): shape is XiGeoShape => shape.type === 'xi-geo';

export function getSelectedGeoShapes(editor: Editor): XiGeoShape[] {
  return (editor.getSelectedShapes() as { type: string }[]).filter(isXiGeo);
}

/**
 * Меняет контур выделенных фигур. Сама фигура остаётся той же, поэтому текст, оформление
 * и привязанные стрелки сохраняются. Рост под текст пересчитывает XiGeoShapeUtil.
 */
export function changeGeoType(editor: Editor, { geo, lockAspect = false }: GeoTypeOption) {
  const shapes = getSelectedGeoShapes(editor).filter(
    ({ props, meta }) => props.geo !== geo || (meta.lockAspect === true) !== lockAspect,
  );
  if (shapes.length === 0) return;

  editor.markHistoryStoppingPoint('change geo type');
  editor.updateShapes(
    shapes.map((shape): DrShapePartial<XiGeoShape> => {
      const { w, h } = shape.props;
      const base = { id: shape.id, type: shape.type, meta: { lockAspect } };
      if (!lockAspect || w === h) return { ...base, props: { geo, growY: 0 } };

      // Та же площадь и тот же центр, в том числе у повёрнутой фигуры
      const side = Math.round(Math.sqrt(w * h));
      const dx = (w - side) / 2;
      const dy = (h - side) / 2;
      const cos = Math.cos(shape.rotation);
      const sin = Math.sin(shape.rotation);
      return {
        ...base,
        x: shape.x + dx * cos - dy * sin,
        y: shape.y + dx * sin + dy * cos,
        props: { geo, w: side, h: side, growY: 0 },
      };
    }),
  );
}
