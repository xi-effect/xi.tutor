import type { TGeoShape } from '../../../../types';
import type { MathFigureKind } from '../../../../shapes/math-figure';
import type { BoardTemplateId } from '../../../../shapes/math-figure/insertBoardTemplate';

export type TShapeOption = {
  name: string;
  icon: React.ReactNode;
  labelKey: string;
  hintKey?: string;
  geo?: TGeoShape;
  lockAspect?: boolean;
  /** Размер фигуры, созданной щелчком, если он отличается от обычного. */
  clickSize?: { w: number; h: number };
  tool?: 'xi-triangle' | 'xi-trapezoid' | 'coordinate-axes';
};

export type SolidFigureOption = {
  kind: MathFigureKind;
  icon: React.ReactNode;
  labelKey: string;
};

export type BoardTemplateOption = {
  id: BoardTemplateId;
  icon: React.ReactNode;
  labelKey: string;
};

export type BoardTemplateGroup = {
  subjectKey: 'math' | 'physics' | 'chemistry';
  items: BoardTemplateOption[];
};

export type ShapesPopupTab = 'flat' | 'solid' | 'templates';
