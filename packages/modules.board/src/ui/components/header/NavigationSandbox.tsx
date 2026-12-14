import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@xipkg/button';
import {
  Draw,
  createDrStore,
  defaultBindingUtils,
  defaultShapeUtils,
  useEditor,
  useValue,
  type Editor,
} from '@ibodr/draw';
import { trackProductEvent } from 'common.utils';
import { useTheme } from 'common.theme';
import { useTranslation } from 'react-i18next';
import { BoardCameraBridge } from '../../../camera/BoardCameraBridge';
import type { NavigationFeedback } from '../../../camera/navigation';
import { NAVIGATION_SANDBOX_CAMERA, navigationSandboxShapes } from '../../../camera/sandboxShapes';
import { BOARD_DRAW_THEMES } from '../../../utils/boardDrawTheme';

function seedSandbox(editor: Editor): void {
  editor.createShapes(navigationSandboxShapes());
  editor.updateInstanceState({ isGridMode: true, isDebugMode: false });
  editor.clearHistory();
  editor.setCamera(NAVIGATION_SANDBOX_CAMERA, { immediate: true });
}

/** Отдельный редактор: тот же мост камеры, но свой документ, история и подписчики. */
export function NavigationSandbox() {
  const { t } = useTranslation('board');
  const { theme } = useTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const store = useMemo(
    () =>
      createDrStore({
        shapeUtils: [...defaultShapeUtils],
        bindingUtils: [...defaultBindingUtils],
      }),
    [],
  );

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    let sent = false;
    const once = () => {
      if (sent) return;
      sent = true;
      trackProductEvent('board-navigation-sandbox');
    };
    node.addEventListener('pointerdown', once);
    node.addEventListener('wheel', once, { passive: true });
    return () => {
      node.removeEventListener('pointerdown', once);
      node.removeEventListener('wheel', once);
    };
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-text-secondary text-xs leading-4">{t('navigation.sandbox.hint')}</p>
      <div
        ref={rootRef}
        data-board-navigation-sandbox=""
        className="border-border-default bg-background-page relative h-56 overflow-hidden rounded-xl border"
      >
        <Draw
          store={store}
          hideUi
          autoFocus={false}
          colorScheme={theme}
          themes={BOARD_DRAW_THEMES}
          className="h-full w-full"
          onMount={(editor) => {
            seedSandbox(editor);
          }}
        >
          <SandboxFocus />
          <BoardCameraBridge />
          <SandboxHud />
        </Draw>
      </div>
    </div>
  );
}

function SandboxFocus() {
  const editor = useEditor();
  useEffect(() => {
    const container = editor.getContainer();
    const focus = () => {
      if (!editor.getInstanceState().isFocused) editor.updateInstanceState({ isFocused: true });
    };
    container.addEventListener('pointerenter', focus);
    return () => container.removeEventListener('pointerenter', focus);
  }, [editor]);
  return null;
}

function SandboxHud() {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const zoom = useValue('sandbox-zoom', () => editor.getZoomLevel(), [editor]);
  const quiet = useRef(false);
  const [notice, setNotice] = useState<{ id: number; feedback: NavigationFeedback } | null>(null);

  useEffect(() => {
    let previous = editor.getCamera();
    return editor.sideEffects.registerAfterChangeHandler('camera', () => {
      const next = editor.getCamera();
      const dx = next.x - previous.x;
      const dy = next.y - previous.y;
      const dz = next.z - previous.z;
      previous = next;
      if (quiet.current) return;
      if (Math.abs(dz) > 1e-4) {
        setNotice({ id: Date.now(), feedback: 'zoom' });
        return;
      }
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
      if (Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5) {
        setNotice({ id: Date.now(), feedback: 'pan-free' });
        return;
      }
      setNotice({
        id: Date.now(),
        feedback: Math.abs(dx) > Math.abs(dy) ? 'pan-x' : 'pan-y',
      });
    });
  }, [editor]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 900);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <>
      {notice ? (
        <div className="bg-background-surface/95 text-text-primary pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-full px-2.5 py-1 text-xs shadow-sm">
          {t(`navigation.effect.${notice.feedback}`)}
        </div>
      ) : null}
      <div className="absolute right-2 bottom-2 z-10 flex items-center gap-2">
        <span className="bg-background-surface/95 text-text-secondary rounded-full px-2 py-1 text-xs tabular-nums">
          {t('navigation.sandbox.zoom', { percent: Math.round(zoom * 100) })}
        </span>
        <Button
          type="button"
          variant="none"
          size="s"
          className="bg-background-surface text-text-primary h-7 rounded-lg px-2 text-xs"
          onClick={() => {
            quiet.current = true;
            editor.setCamera(NAVIGATION_SANDBOX_CAMERA, { animation: { duration: 180 } });
            window.setTimeout(() => {
              quiet.current = false;
            }, 220);
          }}
        >
          {t('navigation.sandbox.reset')}
        </Button>
      </div>
    </>
  );
}
