import { describe, expect, it } from 'vitest';
import { guideRowEffect, GUIDE_ROWS } from '../navigationGuide';
import { describeNavigationWheel } from '../navigation';
import { chooseCameraPreferences, parseCameraPreferences } from '../preferences';
import { getCameraPreferences, resetCameraPreferences, updateCameraPreferences } from '../runtime';
import { navigationSandboxShapes } from '../sandboxShapes';

describe('матрица навигации', () => {
  it('в режиме мыши колёсико, Shift и Ctrl масштабируют', () => {
    expect(
      describeNavigationWheel({
        model: 'mouse',
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        deltaX: 0,
        deltaY: 100,
        pinch: false,
      }).action,
    ).toBe('zoom');
    expect(
      describeNavigationWheel({
        model: 'mouse',
        ctrlKey: false,
        metaKey: false,
        shiftKey: true,
        deltaX: 0,
        deltaY: 100,
        pinch: false,
      }).action,
    ).toBe('zoom');
    expect(
      describeNavigationWheel({
        model: 'mouse',
        ctrlKey: true,
        metaKey: false,
        shiftKey: false,
        deltaX: 0,
        deltaY: 100,
        pinch: false,
      }).action,
    ).toBe('zoom');
    expect(
      describeNavigationWheel({
        model: 'mouse',
        ctrlKey: false,
        metaKey: true,
        shiftKey: false,
        deltaX: 8,
        deltaY: 2,
        pinch: false,
      }).action,
    ).toBe('zoom');
  });

  it('в режиме тачпада колесо двигает доску, Shift — по горизонтали, Ctrl масштабирует', () => {
    const plain = describeNavigationWheel({
      model: 'trackpad',
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      deltaX: 0,
      deltaY: 8,
      pinch: false,
    });
    expect(plain).toMatchObject({ action: 'pan', feedback: 'pan-y' });
    expect(
      describeNavigationWheel({
        model: 'trackpad',
        ctrlKey: false,
        metaKey: false,
        shiftKey: true,
        deltaX: 0,
        deltaY: 8,
        pinch: false,
      }).action,
    ).toBe('pan-x');
    expect(
      describeNavigationWheel({
        model: 'trackpad',
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        deltaX: 6,
        deltaY: 4,
        pinch: false,
      }).feedback,
    ).toBe('pan-free');
    expect(
      describeNavigationWheel({
        model: 'trackpad',
        ctrlKey: true,
        metaKey: false,
        shiftKey: false,
        deltaX: 0,
        deltaY: 4,
        pinch: false,
      }).action,
    ).toBe('zoom');
  });
});

describe('справочник и изоляция', () => {
  it('строки справочника совпадают с матрицей и не зависят от выбора раздела', () => {
    const wheel = GUIDE_ROWS.find((row) => row.id === 'mouse-wheel');
    const pinch = GUIDE_ROWS.find((row) => row.id === 'trackpad-pinch');
    const touch = GUIDE_ROWS.find((row) => row.id === 'touch-move');
    expect(wheel && pinch && touch).toBeTruthy();
    if (!wheel || !pinch || !touch) return;
    expect(guideRowEffect(wheel, 'mouse')).toEqual({ kind: 'same', effect: 'zoom' });
    expect(guideRowEffect(wheel, 'trackpad')).toEqual({ kind: 'same', effect: 'pan-y' });
    expect(guideRowEffect(wheel, 'auto').kind).toBe('split');
    expect(guideRowEffect(pinch, 'mouse')).toEqual({ kind: 'same', effect: 'zoom' });
    expect(guideRowEffect(pinch, 'trackpad')).toEqual({ kind: 'same', effect: 'zoom' });
    expect(guideRowEffect(touch, 'mouse')).toEqual({ kind: 'fixed', effect: 'touch-pan' });
    expect(guideRowEffect(touch, 'trackpad')).toEqual({ kind: 'fixed', effect: 'touch-pan' });
  });

  it('песочница держит свои фигуры отдельно от документа', () => {
    expect(navigationSandboxShapes().map((shape) => shape.type)).toEqual(['geo', 'geo', 'geo']);
  });
});

describe('настройки камеры', () => {
  it('подставляет стандартные значения, если новых полей ещё нет', () => {
    expect(parseCameraPreferences({ updatedAt: 3 })).toMatchObject({
      wheelBehavior: 'zoom',
      pointerDevice: 'auto',
      zoomSpeed: 1,
      panSpeed: 1,
      updatedAt: 3,
    });
    expect(parseCameraPreferences({ pointerDevice: 'trackpad' }).pointerDevice).toBe('trackpad');
    expect(parseCameraPreferences({ pointerDevice: 'keyboard' }).pointerDevice).toBe('auto');
  });

  it('оставляет локальный выбор устройства, даже если на сервере запись новее', () => {
    const cached = parseCameraPreferences({ pointerDevice: 'mouse', updatedAt: 1 });
    const server = parseCameraPreferences({ pointerDevice: 'trackpad', updatedAt: 50 });
    expect(chooseCameraPreferences({ cached, server }).pointerDevice).toBe('mouse');
    expect(chooseCameraPreferences({ cached: null, server }).pointerDevice).toBe('trackpad');
  });

  it('удерживает скорость в диапазоне 25–200%', () => {
    expect(parseCameraPreferences({ zoomSpeed: 9, panSpeed: 0 }).zoomSpeed).toBe(2);
    expect(parseCameraPreferences({ zoomSpeed: 9, panSpeed: 0 }).panSpeed).toBe(0.25);
  });

  it('сброс возвращает режим и скрытые скорости к значениям по умолчанию', () => {
    updateCameraPreferences({ pointerDevice: 'mouse', zoomSpeed: 2, panSpeed: 0.5 });
    expect(getCameraPreferences()).toMatchObject({
      pointerDevice: 'mouse',
      zoomSpeed: 2,
      panSpeed: 0.5,
    });
    resetCameraPreferences();
    expect(getCameraPreferences()).toMatchObject({
      pointerDevice: 'auto',
      zoomSpeed: 1,
      panSpeed: 1,
    });
  });
});
