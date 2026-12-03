import { describe, expect, it } from 'vitest';
import {
  defaultShortcutSettings,
  resolveAllShortcuts,
  setCameraWheelMode,
  wheelBinding,
} from 'modules.shortcuts';
import { decideBoardWheel, isLikelyTrackpadWheel, nextCamera } from '../decideWheel';
import { parseCameraPreferences } from '../preferences';

const gesture = {
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  rawDeltaX: 0,
  rawDeltaY: 120,
};

describe('назначение колеса', () => {
  it('в режиме перемещения обычное колесо двигает доску, а Ctrl меняет масштаб', () => {
    setCameraWheelMode('pan');
    const resolved = resolveAllShortcuts(defaultShortcutSettings(), 'windows');
    expect(
      decideBoardWheel({
        mode: 'pan',
        gesture,
        resolved,
        platform: 'windows',
      }),
    ).toBe('pan');
    expect(
      decideBoardWheel({
        mode: 'pan',
        gesture: { ...gesture, ctrlKey: true },
        resolved,
        platform: 'windows',
      }),
    ).toBe('zoom');
  });

  it('в режиме масштаба меняет действия местами и не трогает горизонтальный жест', () => {
    setCameraWheelMode('zoom');
    const resolved = resolveAllShortcuts(defaultShortcutSettings(), 'windows');
    expect(decideBoardWheel({ mode: 'zoom', gesture, resolved, platform: 'windows' })).toBe('zoom');
    expect(
      decideBoardWheel({
        mode: 'zoom',
        gesture: { ...gesture, ctrlKey: true },
        resolved,
        platform: 'windows',
      }),
    ).toBe('pan');
    expect(
      decideBoardWheel({
        mode: 'zoom',
        gesture: { ...gesture, shiftKey: true },
        resolved,
        platform: 'windows',
      }),
    ).toBe('pan-x');
  });

  it('не выполняет два действия, если одно колесо назначено дважды', () => {
    setCameraWheelMode('pan');
    const resolved = resolveAllShortcuts(defaultShortcutSettings(), 'windows');
    const conflicted = resolved.map((item) => {
      if (item.action.id !== 'board.viewport.wheelPan') return item;
      return { ...item, bindings: [wheelBinding('vertical', ['Primary'])] };
    });
    expect(
      decideBoardWheel({
        mode: 'pan',
        gesture: { ...gesture, ctrlKey: true },
        resolved: conflicted,
        platform: 'windows',
      }),
    ).toBe('none');
  });

  it('масштабирует к точке под курсором', () => {
    const before = { x: 40, y: -15, z: 2 };
    const screen = { x: 80, y: 30 };
    const pageX = screen.x / before.z - before.x;
    const pageY = screen.y / before.z - before.y;
    const after = nextCamera({
      camera: before,
      screen,
      delta: { x: 0, y: -4, z: 0 },
      action: 'zoom',
      zoomSpeed: 1,
      panSpeed: 1,
      invertZoom: false,
    });
    expect(after).not.toBeNull();
    if (!after) return;
    expect(after.z).not.toBe(before.z);
    expect(screen.x / after.z - after.x).toBeCloseTo(pageX);
    expect(screen.y / after.z - after.y).toBeCloseTo(pageY);
    const again = nextCamera({
      camera: after,
      screen,
      delta: { x: 0, y: -4, z: 0 },
      action: 'zoom',
      zoomSpeed: 1,
      panSpeed: 1,
      invertZoom: false,
    });
    expect(again).not.toBeNull();
    if (!again) return;
    expect(screen.x / again.z - again.x).toBeCloseTo(pageX);
    expect(screen.y / again.z - again.y).toBeCloseTo(pageY);
  });

  it('не принимает щелчок колеса за трекпад', () => {
    expect(isLikelyTrackpadWheel({ deltaMode: 0, deltaX: 0, deltaY: 4 })).toBe(false);
    expect(isLikelyTrackpadWheel({ deltaMode: 0, deltaX: 0, deltaY: 1.5 })).toBe(false);
    expect(isLikelyTrackpadWheel({ deltaMode: 0, deltaX: 2, deltaY: 3 })).toBe(true);
  });
});

describe('настройки камеры', () => {
  it('подставляет стандартные значения, если новых полей ещё нет', () => {
    expect(parseCameraPreferences({ updatedAt: 3 })).toMatchObject({
      wheelBehavior: 'zoom',
      zoomSpeed: 1,
      panSpeed: 1,
      updatedAt: 3,
    });
  });

  it('удерживает скорость в диапазоне 25–200%', () => {
    expect(parseCameraPreferences({ zoomSpeed: 9, panSpeed: 0 }).zoomSpeed).toBe(2);
    expect(parseCameraPreferences({ zoomSpeed: 9, panSpeed: 0 }).panSpeed).toBe(0.25);
  });
});
