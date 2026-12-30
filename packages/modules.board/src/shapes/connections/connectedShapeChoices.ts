import type { ConnectedShapeChoice, DrShape } from '@ibodr/draw';
import { useDrawStore } from '../../store/useDrawStore';
import type { TGeoShape } from '../../types';
import { getDiagramSize } from '../geo/geoSizes';

export type ConnectedShapeOption =
  | { type: 'same' }
  | { type: 'line' }
  | { type: 'note' }
  | { type: 'text' }
  | { type: 'geo'; geo: TGeoShape; lockAspect?: boolean };

type GeoLook = Record<'color' | 'labelColor' | 'fill' | 'size' | 'borderColor' | 'dash', string>;

const GEO_LOOK_PROPS = ['color', 'labelColor', 'fill', 'size', 'borderColor', 'dash'] as const;

/** Фигура берёт оформление у исходной фигуры, а у стикера или текста — последнее выбранное. */
function getGeoLook(source: DrShape): Partial<GeoLook> {
  if (source.type === 'xi-geo' || source.type === 'xi-polygon') {
    const props = source.props as Partial<GeoLook>;
    return Object.fromEntries(GEO_LOOK_PROPS.map((key) => [key, props[key]]));
  }
  const { geoColor, geoFillType, geoBorderThickness, geoBorderColor } = useDrawStore.getState();
  return {
    color: geoColor,
    fill: geoFillType,
    size: geoBorderThickness,
    borderColor: geoBorderColor,
  };
}

/** Новая фигура примерно той же площади, что исходная: схема остаётся в одном масштабе. */
function getGeoSize(source: DrShape, geo: TGeoShape) {
  const size = getDiagramSize(geo);
  if (source.type !== 'xi-geo') return size;

  const { w, h } = source.props as { w: number; h: number };
  const scale = Math.min(Math.max(Math.sqrt((w * h) / (size.w * size.h)), 0.5), 4);
  return { w: Math.round(size.w * scale), h: Math.round(size.h * scale) };
}

export function getConnectedShapeChoice(
  source: DrShape,
  option: ConnectedShapeOption,
): ConnectedShapeChoice {
  switch (option.type) {
    case 'same':
    case 'line':
      return { type: option.type };
    case 'note':
      return {
        type: 'shape',
        shape: {
          type: 'note',
          opacity: 1,
          props: { color: useDrawStore.getState().stickerColor },
        },
      };
    case 'text':
      return { type: 'shape', shape: { type: 'text', opacity: 1, props: { color: 'black' } } };
    case 'geo': {
      const { geo, lockAspect } = option;
      return {
        type: 'shape',
        shape: {
          type: 'xi-geo',
          opacity: source.opacity,
          meta: lockAspect ? { lockAspect } : {},
          props: { ...getGeoLook(source), ...getGeoSize(source, geo), geo },
        },
      };
    }
  }
}
