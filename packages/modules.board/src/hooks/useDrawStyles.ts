import { useCallback } from 'react';
import {
  DefaultFillStyle,
  useEditor,
  DefaultColorStyle,
  DefaultSizeStyle,
  STROKE_SIZES,
} from '@ibodr/draw';
import { DEFAULT_PEN_COLOR, DEFAULT_PEN_OPACITY, DEFAULT_PEN_THICKNESS } from '../config';
import { BorderColorStyle } from '../shapes/shapeStyles';
import { useDrawStore } from '../store';
import type { PenThickness } from '../store/useDrawStore';
import { TFill, ToolType } from '../types';
import { applyPenDash } from '../utils/toolDash';

export const useDrawStyles = () => {
  const editor = useEditor();
  const { geoColor, geoBorderColor, geoFillType, geoBorderThickness } = useDrawStore();

  const resetToDefaults = useCallback(() => {
    if (!editor) return;

    editor.setStyleForNextShapes(DefaultColorStyle, DEFAULT_PEN_COLOR);
    editor.setStyleForNextShapes(DefaultSizeStyle, DEFAULT_PEN_THICKNESS);
    editor.setOpacityForNextShapes(DEFAULT_PEN_OPACITY);
  }, [editor]);

  const applyStoreStylesForShape = useCallback(
    (toolName: ToolType) => {
      if (!editor) return;

      if (toolName === 'pen') {
        // Иначе заливка от фигур (semi) остаётся на карандаше и заливает замкнутый штрих.
        editor.setStyleForNextShapes(DefaultFillStyle, 'none');
        // Пунктир выбранной линии не должен переходить на карандаш.
        applyPenDash(editor);
      }

      if (toolName === 'xi-geo') {
        editor.setStyleForNextShapes(DefaultFillStyle, geoFillType);
        editor.setStyleForNextShapes(
          BorderColorStyle,
          geoBorderColor as typeof BorderColorStyle.defaultValue,
        );
        editor.setStyleForNextShapes(DefaultColorStyle, geoColor);
        editor.setStyleForNextShapes(DefaultSizeStyle, geoBorderThickness);
      }
    },
    [editor, geoFillType, geoBorderColor, geoColor, geoBorderThickness],
  );

  const setColor = useCallback(
    (colorName: string) => {
      if (!editor) return;
      try {
        editor.setStyleForNextShapes(DefaultColorStyle, colorName);
      } catch (error) {
        console.warn('Error setting color:', error);
      }
    },
    [editor],
  );

  const setThickness = useCallback(
    (size: PenThickness) => {
      if (!editor) return;
      try {
        editor.setStyleForNextShapes(DefaultSizeStyle, size);
      } catch (error) {
        console.warn('Error setting thickness:', error);
      }
    },
    [editor],
  );

  const setThicknessPx = useCallback(
    (px: number) => {
      if (!editor) return;
      try {
        // Подменяем размер 'l' на произвольное значение в пикселях
        STROKE_SIZES.l = px;
        editor.setStyleForNextShapes(DefaultSizeStyle, 'l');
      } catch (error) {
        console.warn('Error setting thickness px:', error);
      }
    },
    [editor],
  );

  const setOpacity = useCallback(
    (opacity: number) => {
      if (!editor) return;
      try {
        // Конвертируем из процентов (0-100) в десятичную дробь (0-1)
        const alpha = opacity / 100;
        editor.setOpacityForNextShapes(alpha);
      } catch (error) {
        console.warn('Error setting opacity:', error);
      }
    },
    [editor],
  );

  const setSelectedShapesColor = useCallback(
    (colorName: string) => {
      if (!editor) return;
      editor.markHistoryStoppingPoint('shape color');
      editor.setStyleForSelectedShapes(
        DefaultColorStyle,
        colorName as
          | 'black'
          | 'blue'
          | 'red'
          | 'green'
          | 'orange'
          | 'yellow'
          | 'violet'
          | 'light-violet'
          | 'light-blue'
          | 'grey'
          | 'light-green'
          | 'light-red'
          | 'white',
      );
    },
    [editor],
  );

  const setSelectedShapesBorderColor = useCallback(
    (colorName: string) => {
      if (!editor) return;

      editor.markHistoryStoppingPoint('border color');
      editor.setStyleForSelectedShapes(
        BorderColorStyle,
        colorName as typeof BorderColorStyle.defaultValue,
      );
    },
    [editor],
  );

  const setSelectedShapesFillType = useCallback(
    (fillType: TFill) => {
      if (!editor) return;

      editor.markHistoryStoppingPoint('fill type');
      editor.setStyleForSelectedShapes(DefaultFillStyle, fillType);
    },
    [editor],
  );

  const setSelectedShapesThickness = useCallback(
    (size: PenThickness) => {
      if (!editor) return;
      editor.setStyleForSelectedShapes(DefaultSizeStyle, size);
    },
    [editor],
  );

  const setSelectedShapesOpacity = useCallback(
    (opacity: number) => {
      if (!editor) return;
      const alpha = opacity / 100;
      editor.setOpacityForSelectedShapes(alpha);
    },
    [editor],
  );

  return {
    resetToDefaults,
    setColor,
    setThickness,
    setThicknessPx,
    setOpacity,
    setSelectedShapesColor,
    setSelectedShapesThickness,
    setSelectedShapesOpacity,
    setSelectedShapesBorderColor,
    setSelectedShapesFillType,
    applyStoreStylesForShape,
  };
};
