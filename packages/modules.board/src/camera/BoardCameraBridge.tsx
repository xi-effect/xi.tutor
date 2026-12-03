import { useEffect } from 'react';
import { useEditor, type Editor } from '@ibodr/draw';
import { detectPlatform, getResolvedShortcuts, getShortcutSettings } from 'modules.shortcuts';
import {
  decideBoardWheel,
  isTrackpadPinch,
  nextCamera,
  panButtonFromResolved,
  wheelDeviceForGesture,
  type PinchGestureState,
  type WheelDevice,
} from './decideWheel';
import { normalizeBoardWheel } from './normalizeBoardWheel';
import { getCameraPreferences, subscribeCameraPreferences } from './runtime';
import { subscribeShortcuts } from 'modules.shortcuts';

type WheelGesture = {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  deltaX: number;
  deltaY: number;
  deltaZ: number;
  deltaMode: number;
  rawDeltaX: number;
  rawDeltaY: number;
  trackpad: boolean;
};

type CameraEditor = Editor & {
  setCameraTuning?: (opts: {
    wheelBehavior?: 'pan' | 'zoom' | 'none';
    zoomSpeed?: number;
    panSpeed?: number;
  }) => Editor;
  setCameraGestures?: (
    gestures: {
      panButton: number | null;
      resolveWheel: (gesture: WheelGesture) => 'zoom' | 'pan' | 'pan-x' | 'none' | null;
    } | null,
  ) => Editor;
};

function isTextTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"], math-field'));
}

function wheelShouldPassToShape(editor: Editor): boolean {
  const id = editor.getEditingShapeId();
  if (!id) return false;
  const shape = editor.getShape(id);
  if (!shape) return false;
  const util = editor.getShapeUtil(shape);
  if (!util.canScroll(shape)) return false;
  const bounds = editor.getShapePageBounds(id);
  return Boolean(bounds?.containsPoint(editor.inputs.getCurrentPagePoint()));
}

function readInputMode(editor: Editor): 'mouse' | 'trackpad' | null {
  const mode = editor.user.getUserPreferences().inputMode;
  return mode === 'mouse' || mode === 'trackpad' ? mode : null;
}

/**
 * Курсор в координатах вьюпорта — тех же, в которых камера держит точку страницы.
 * Берём само событие колеса, а не последнюю позицию указателя: она отстаёт и масштаб уезжает.
 */
function wheelViewportPoint(editor: Editor, event: WheelEvent): { x: number; y: number } {
  const bounds = editor.getViewportScreenBounds();
  const x = event.clientX - bounds.x;
  const y = event.clientY - bounds.y;
  if ((event.clientX !== 0 || event.clientY !== 0) && Number.isFinite(x) && Number.isFinite(y)) {
    return { x, y };
  }
  const current = editor.inputs.getCurrentScreenPoint();
  return { x: current.x, y: current.y };
}

/**
 * Колесо обрабатывается здесь, а встроенный обработчик выключен.
 * Иначе редактор на мелких дельтах macOS панорамирует вместо масштаба к курсору.
 */
function attachWheelFallback(editor: Editor): () => void {
  let gesture: (PinchGestureState & { key: string; device: WheelDevice }) | null = null;
  const onWheel = (event: WheelEvent) => {
    const canvas = editor.getContainer().querySelector('.dr-canvas');
    if (!canvas || !(event.target instanceof Node) || !canvas.contains(event.target)) return;
    if (!editor.getInstanceState().isFocused) return;
    if (isTextTarget(event.target) || wheelShouldPassToShape(editor)) return;
    if (editor.getCameraOptions().isLocked) return;

    const prefs = getCameraPreferences();
    const inputMode = readInputMode(editor);
    const wheelEvent = event as WheelEvent & { wheelDeltaY?: number };
    const gestureKey = `${event.metaKey}:${event.altKey}:${event.shiftKey}`;
    const device = wheelDeviceForGesture({
      deltaMode: event.deltaMode,
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      wheelDeltaY: wheelEvent.wheelDeltaY,
      ctrlKey: event.ctrlKey && !event.metaKey,
      inputMode,
      timeStamp: event.timeStamp,
      key: gestureKey,
      previous: gesture,
    });
    const pinchState = isTrackpadPinch({
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      deltaMode: event.deltaMode,
      timeStamp: event.timeStamp,
      previous: gesture,
    });
    gesture = {
      key: gestureKey,
      device,
      last: event.timeStamp,
      panning: !pinchState.pinch && device === 'trackpad',
      pinchFrames: pinchState.pinchFrames,
    };
    // Щипок подтверждается удержанием. Случайный ctrl посреди сдвига остаётся сдвигом.
    const action = pinchState.pinch
      ? 'zoom'
      : device === 'trackpad'
        ? 'pan'
        : decideBoardWheel({
            mode: prefs.wheelBehavior,
            gesture: {
              ctrlKey: event.ctrlKey,
              metaKey: event.metaKey,
              altKey: event.altKey,
              shiftKey: event.shiftKey,
              rawDeltaX: event.deltaX,
              rawDeltaY: event.deltaY,
            },
            resolved: getResolvedShortcuts(),
            platform: detectPlatform(),
            enabled: getShortcutSettings().enabled,
          });
    if (action === 'none') return;
    const delta = normalizeBoardWheel(event);
    if (delta.x === 0 && delta.y === 0 && Math.abs(delta.z) < 1e-8) return;
    const next = nextCamera({
      camera: editor.getCamera(),
      screen: wheelViewportPoint(editor, event),
      delta,
      action,
      zoomSpeed: prefs.zoomSpeed,
      panSpeed: prefs.panSpeed,
      invertZoom:
        action === 'zoom' &&
        inputMode === 'mouse' &&
        editor.user.getUserPreferences().isZoomDirectionInverted === true,
    });
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    editor.setCamera(next, { immediate: true });
  };
  window.addEventListener('wheel', onWheel, { capture: true, passive: false });
  return () => window.removeEventListener('wheel', onWheel, true);
}

/** Передаёт режим, скорости и назначение жестов в редактор доски. */
export function BoardCameraBridge() {
  const editor = useEditor();

  useEffect(() => {
    const cameraEditor = editor as CameraEditor;
    const sync = () => {
      const prefs = getCameraPreferences();
      if (cameraEditor.setCameraTuning) {
        cameraEditor.setCameraTuning({
          wheelBehavior: 'none',
          zoomSpeed: prefs.zoomSpeed,
          panSpeed: prefs.panSpeed,
        });
      } else {
        const options = editor.getCameraOptions();
        if (
          options.wheelBehavior !== 'none' ||
          options.zoomSpeed !== prefs.zoomSpeed ||
          options.panSpeed !== prefs.panSpeed
        ) {
          editor.setCameraOptions({
            wheelBehavior: 'none',
            zoomSpeed: prefs.zoomSpeed,
            panSpeed: prefs.panSpeed,
          });
        }
      }
      cameraEditor.setCameraGestures?.({
        panButton: panButtonFromResolved(getResolvedShortcuts()),
        resolveWheel: (gesture) =>
          decideBoardWheel({
            mode: getCameraPreferences().wheelBehavior,
            gesture,
            resolved: getResolvedShortcuts(),
            platform: detectPlatform(),
            enabled: getShortcutSettings().enabled,
          }),
      });
    };
    sync();
    const unsubShortcuts = subscribeShortcuts(sync);
    const unsubCamera = subscribeCameraPreferences(sync);
    const detach = attachWheelFallback(editor);
    return () => {
      unsubShortcuts();
      unsubCamera();
      detach();
      cameraEditor.setCameraGestures?.(null);
    };
  }, [editor]);

  return null;
}
