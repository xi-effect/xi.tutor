import { create } from 'zustand';
import type { TGeoShape } from '../../types';

type GeoDrawIntent = {
  geo: TGeoShape;
  lockAspect: boolean;
  /** Размер фигуры, созданной щелчком. По умолчанию размер задаёт сама фигура. */
  clickSize?: { w: number; h: number };
};

type GeoDrawIntentState = GeoDrawIntent & {
  setIntent: (intent: GeoDrawIntent) => void;
};

/** Локальный режим построения фигур. Не пишется в документ и не синхронизируется. */
export const useGeoDrawIntent = create<GeoDrawIntentState>((set) => ({
  geo: 'rectangle',
  lockAspect: false,
  setIntent: ({ geo, lockAspect, clickSize }) => set({ geo, lockAspect, clickSize }),
}));

export function getGeoDrawIntent(): GeoDrawIntent {
  const { geo, lockAspect, clickSize } = useGeoDrawIntent.getState();
  return { geo, lockAspect, clickSize };
}
