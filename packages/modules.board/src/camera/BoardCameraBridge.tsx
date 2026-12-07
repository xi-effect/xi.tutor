import { useEffect } from 'react';
import { useEditor, type Editor } from '@ibodr/draw';
import { getResolvedShortcuts, subscribeShortcuts } from 'modules.shortcuts';
import { panButtonFromResolved } from './decideWheel';
import type { WheelDevice } from './navigation';
import {
  getCameraPreferences,
  noteDetectedPointerDevice,
  subscribeCameraPreferences,
} from './runtime';

type CameraEditor = Editor & {
  setCameraTuning?: (opts: {
    wheelBehavior?: 'pan' | 'zoom' | 'none';
    zoomSpeed?: number;
    panSpeed?: number;
  }) => Editor;
  setCameraGestures?: (
    gestures: {
      panButton: number | null;
    } | null,
  ) => Editor;
  getLastWheelDevice?: () => WheelDevice | null;
};

function syncInputMode(editor: Editor): void {
  const preference = getCameraPreferences().pointerDevice;
  const wanted = preference === 'auto' ? null : preference;
  const current = editor.user.getUserPreferences().inputMode ?? null;
  if (current !== wanted) editor.user.updateUserPreferences({ inputMode: wanted });
}

/**
 * Передаёт режим, скорости и кнопку панорамирования в редактор.
 * Колесо считает сам редактор: отдельного обработчика здесь нет.
 */
export function BoardCameraBridge() {
  const editor = useEditor();

  useEffect(() => {
    const cameraEditor = editor as CameraEditor;
    const sync = () => {
      const prefs = getCameraPreferences();
      syncInputMode(editor);
      if (cameraEditor.setCameraTuning) {
        cameraEditor.setCameraTuning({
          wheelBehavior: 'pan',
          zoomSpeed: prefs.zoomSpeed,
          panSpeed: prefs.panSpeed,
        });
      } else {
        const options = editor.getCameraOptions();
        if (options.zoomSpeed !== prefs.zoomSpeed || options.panSpeed !== prefs.panSpeed) {
          editor.setCameraOptions({
            zoomSpeed: prefs.zoomSpeed,
            panSpeed: prefs.panSpeed,
          });
        }
      }
      cameraEditor.setCameraGestures?.({
        panButton: panButtonFromResolved(getResolvedShortcuts()),
      });
    };
    const onEvent = (info: { type: string; wheelDevice?: WheelDevice }) => {
      if (info.type !== 'wheel' || !info.wheelDevice) return;
      noteDetectedPointerDevice(info.wheelDevice);
    };
    sync();
    const unsubShortcuts = subscribeShortcuts(sync);
    const unsubCamera = subscribeCameraPreferences(sync);
    editor.on('event', onEvent);
    return () => {
      unsubShortcuts();
      unsubCamera();
      editor.off('event', onEvent);
      cameraEditor.setCameraGestures?.(null);
    };
  }, [editor]);

  return null;
}
