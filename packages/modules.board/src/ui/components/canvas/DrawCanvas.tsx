import { LoadingScreen } from 'common.ui';
import { saveBlob } from 'common.platform';
import { boardChromeZClass, boardPanelClass } from '../../boardTheme';
import { useKeyPress } from 'common.utils';
import { useTheme } from 'common.theme';
import { JSX } from 'react/jsx-runtime';
import { useEffect, useId, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Editor, Draw, DrawProps } from '@ibodr/draw';
import { useShortcutRevision } from 'modules.shortcuts';
import { BoardCameraBridge } from '../../../camera/BoardCameraBridge';
import { createBoardUiOverrides } from '../../../shortcuts/boardUiOverrides';
import { createDrawShortcutController } from '../../../shortcuts/ownedDrawShortcuts';
import { useSearch } from '@tanstack/react-router';
import i18n from 'i18next';
import { useTranslation } from 'react-i18next';
import { cloneDroppedFile, useRetryFileQueue } from 'common.services';
import { usePlanLimits } from 'common.subscription';
import {
  useLockedShapeSelection,
  useDrawClipboard,
  useOverlayRepaintOnSelection,
  useEditOnTypeForLabels,
  useBoardControlPointer,
  useProductBoardAnalytics,
  useMiroPasteNotice,
  useBoardDeepLinkFocus,
  useBoardBackgroundSync,
} from '../../../hooks';
import { BoardProblem } from '../../../utils/boardProblem';
import { useYjsContext } from '../../../providers/YjsProvider';
import { buildBoardSnapshot, downloadBoardArchive } from '../../../utils/downloadBoardArchive';
import { hiddenComponents } from '../../../utils/customConfig';
import { BOARD_DRAW_THEMES } from '../../../utils/boardDrawTheme';
import { Header } from '../header';
import { Navbar } from '../toolbar';
import { BoardChromeProvider } from '../../BoardChromeProvider';
import { BoardToolLayer } from '../../boardToolLayer';
import { useBoardChrome } from '../../useBoardChrome';
import { BoardCanvasBackground } from './BoardCanvasBackground';
import { BoardCollaboratorCursors } from './BoardCollaboratorCursors';
import { CollaboratorCursor } from './CollaboratorCursor';
import { CanvasOverlays } from './CanvasOverlays';
import { FollowBanner } from './FollowBanner';
import { BOARD_ZOOM_STEPS } from './followCamera';
import { useFollowLeaderCamera } from './useFollowLeaderCamera';
import { DrawZoomPanel } from './DrawZoomPanel';
import { UndoRedo } from '../toolbar/UndoRedo';
import '@ibodr/draw/draw.css';
import 'katex/dist/katex.min.css';
import './customstyles.css';
import {
  applyDrawStrokeClosePreference,
  isShapeErasable,
  isEditableTarget,
  resetInflatedDrawScale,
} from '../../../utils';
import { TextEditorToolbarWithContext } from '../../../shapes/text/TextEditorToolbarWithContext';
import { boardTextOptions } from '../../../shapes/text/boardTextOptions';
import '../../../shapes/text/fonts/board-typing-fonts.css';
import { insertAsset } from '../../../utils/uploadAsset';
import {
  registerBoardElementLimit,
  syncBoardMaxShapesPerPage,
} from '../../../utils/boardElementLimit';
import { registerBoardAssetHygiene } from '../../../utils/boardAssetHygiene';
import { hasBoardDeepLinkSearch, type BoardDeepLinkSearch } from '../../../utils/boardDeepLink';
import { isBoardStoreReady } from '../../../utils/boardStoreStatus';
import {
  decideInitialBoardCamera,
  focusDemoBoardGuide,
  hasDemoBoardGuide,
  isUserCameraMove,
} from '../../../demo/demoBoardGuideCamera';
import { useDrawStore, useFollowUserStore, useBoardPreferencesStore } from '../../../store';
import { boardCustomShapeUtils } from '../../../shapes/boardShapeUtils';
import { boardOverlayUtils } from '../../../shapes/connections';
import { boardCustomTools } from '../../../shapes/boardCustomTools';
import { registerEmbedGuard } from '../../../shapes/embed/embedGuard';
import { rememberBoardInsertPoint } from '../../../utils/boardInsertPoint';
import { registerBoardToolPolicy, unlockBoardTool } from '../../../tools';

async function waitForBoardUploadToken(
  tokenRef: MutableRefObject<string>,
  timeoutMs = 15_000,
): Promise<string> {
  if (tokenRef.current) return tokenRef.current;

  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (tokenRef.current) return tokenRef.current;
  }

  return tokenRef.current;
}

export const DrawCanvas = ({
  token,
  ...props
}: JSX.IntrinsicAttributes & DrawProps & { token: string }) => {
  const [editor, setEditor] = useState<Editor | null>(null);
  const shortcutRevision = useShortcutRevision();
  const boardInstanceId = useId();
  const shortcutController = useMemo(
    () => createDrawShortcutController(boardInstanceId),
    [boardInstanceId, shortcutRevision],
  );
  const boardUiOverrides = useMemo(() => {
    void shortcutRevision;
    return createBoardUiOverrides();
  }, [shortcutRevision]);
  const maxBoardElements = usePlanLimits().maxBoardElements;

  const { selectedElementId, selectElement, showDebugInfo } = useDrawStore();
  const { theme } = useTheme();
  const [shapeCount, setShapeCount] = useState(0);
  const {
    store,
    status,
    error: boardError,
    retryAuth,
    isReadonly,
    getUserCamera,
    setUserCamera,
    provider,
  } = useYjsContext();
  const { followingPresenceId, broadcasterPresenceId } = useFollowUserStore();
  const allowPresentationZoom =
    broadcasterPresenceId != null && followingPresenceId === broadcasterPresenceId;
  const appliedInitialCameraRef = useRef(false);
  const userMovedCameraRef = useRef(false);
  const savedCameraRestoredRef = useRef(false);
  const cameraSettleRef = useRef({ startedAt: 0, w: 0, h: 0 });
  const getUserCameraRef = useRef(getUserCamera);
  getUserCameraRef.current = getUserCamera;
  const didResetDrawScaleRef = useRef(false);
  const search = useSearch({ strict: false }) as BoardDeepLinkSearch;
  const hasDeepLink = hasBoardDeepLinkSearch(search);

  useProductBoardAnalytics({
    editor,
    awareness: provider.awareness ?? null,
    enabled: status === 'synced-remote',
  });
  useMiroPasteNotice({
    editor,
    enabled: isBoardStoreReady(status) && !isReadonly,
  });

  const drawComponents = useMemo(
    () => ({
      ...hiddenComponents,
      Background: BoardCanvasBackground,
      InFrontOfTheCanvas: CanvasOverlays,
      CollaboratorCursor,
      CollaboratorCursors: BoardCollaboratorCursors,
      RichTextToolbar: TextEditorToolbarWithContext,
    }),
    [],
  );

  useLockedShapeSelection(editor);
  useBoardControlPointer(editor);
  useDrawClipboard(editor, token);
  useOverlayRepaintOnSelection(editor);
  useEditOnTypeForLabels(editor);
  useBoardDeepLinkFocus({ editor, ready: isBoardStoreReady(status) });
  useBoardBackgroundSync(editor);
  const { addToQueue } = useRetryFileQueue();
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const addToQueueRef = useRef(addToQueue);
  addToQueueRef.current = addToQueue;

  useEffect(() => {
    if (!editor) return;
    return registerBoardElementLimit(editor);
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    syncBoardMaxShapesPerPage(editor);
  }, [editor, maxBoardElements]);

  // Viewport bounds должны совпадать с .dr-canvas — overlay выделения рисуется на canvas
  // внутри этого элемента; синхронизация по .dr-container смещает screenBounds.
  useEffect(() => {
    if (!editor) return;

    const container = editor.getContainer();

    const syncViewport = () => {
      const canvasEl = container.querySelector<HTMLElement>('.dr-canvas');
      if (canvasEl) editor.updateViewportScreenBounds(canvasEl);
    };

    syncViewport();
    const rafId = requestAnimationFrame(syncViewport);
    const settleTimer = window.setTimeout(syncViewport, 100);

    const ro = new ResizeObserver(syncViewport);
    ro.observe(container);
    window.addEventListener('resize', syncViewport);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      ro.disconnect();
      window.removeEventListener('resize', syncViewport);
    };
  }, [editor]);

  useEffect(() => {
    return () => {
      const win = window as unknown as {
        getBoardSnapshot?: () => unknown;
        showBoardImportOption?: () => void;
        downloadBoardArchive?: (password: string) => Promise<unknown>;
      };
      delete win.getBoardSnapshot;
      delete win.showBoardImportOption;
      delete win.downloadBoardArchive;
    };
  }, []);

  useKeyPress('Backspace', (event) => {
    if (isEditableTarget(event.target)) return;
    if (editor?.getEditingShapeId()) return;
    if (selectedElementId) {
      selectElement(null);
    }
  });

  // Устанавливаем isReadonly для editor и блокируем взаимодействие
  useEffect(() => {
    if (!editor) return;

    editor.updateInstanceState({ isReadonly });

    if (isReadonly) {
      // В readonly режиме запрещаем выделение и снимаем текущее выделение
      editor.selectNone();
      unlockBoardTool(editor);
      editor.interrupt();
      // Блокируем все инструменты, переключаемся на hand (инструмент перемещения без редактирования)
      editor.setCurrentTool('hand');

      // Блокируем выделение элементов более агрессивно
      const handlePointerDown = (e: PointerEvent) => {
        const target = e.target as HTMLElement;
        // Блокируем все клики на элементы и их дочерние элементы
        if (
          target.closest('.dr-shape') ||
          target.closest('.dr-selected') ||
          target.closest('[data-shape-id]') ||
          target.closest('.dr-svg-container')
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          return false;
        }
      };

      const handleClick = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (
          target.closest('.dr-shape') ||
          target.closest('.dr-selected') ||
          target.closest('[data-shape-id]')
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          return false;
        }
      };

      const container = editor.getContainer();
      container.addEventListener('pointerdown', handlePointerDown, {
        capture: true,
        passive: false,
      });
      container.addEventListener('click', handleClick, { capture: true, passive: false });

      let isSelecting = false;

      // Снимаем выделение только при изменениях session-состояния (не presence каждые ~80ms)
      const unsubscribe = editor.store.listen(
        () => {
          if (isSelecting) return;

          const currentSelectedIds = editor.getSelectedShapeIds();
          if (currentSelectedIds.length > 0) {
            isSelecting = true;
            requestAnimationFrame(() => {
              editor.selectNone();
              isSelecting = false;
            });
          }
        },
        { scope: 'session' },
      );

      const cleanup = () => {
        container.removeEventListener('pointerdown', handlePointerDown, { capture: true });
        container.removeEventListener('click', handleClick, { capture: true });
        unsubscribe();
      };

      return cleanup;
    }
  }, [editor, isReadonly]);

  // Камеру демодоски ставим после раскладки холста и только на первом заходе.
  // Сдвиг пользователя и сохранённая камера следующих заходов это перебивают.
  useEffect(() => {
    if (!editor || !isBoardStoreReady(status) || hasDeepLink) return;

    if (cameraSettleRef.current.startedAt === 0) {
      cameraSettleRef.current.startedAt = Date.now();
    }

    let applying = false;

    const rememberFrame = (width: number, height: number) => {
      cameraSettleRef.current.w = width;
      cameraSettleRef.current.h = height;
      appliedInitialCameraRef.current = true;
    };

    const apply = () => {
      if (applying) return;
      applying = true;
      try {
        const viewport = editor.getViewportScreenBounds();
        const saved = getUserCameraRef.current();
        const decision = decideInitialBoardCamera({
          viewport: { w: viewport.width, h: viewport.height },
          hasSavedCamera: saved != null,
          savedRestored: savedCameraRestoredRef.current,
          userMoved: userMovedCameraRef.current,
          hasGuide: hasDemoBoardGuide(editor),
          pageHasShapes: editor.getCurrentPageShapes().length > 0,
          framed: { w: cameraSettleRef.current.w, h: cameraSettleRef.current.h },
          elapsedMs: Date.now() - cameraSettleRef.current.startedAt,
          placed: appliedInitialCameraRef.current,
        });

        if (decision === 'wait' || decision === 'keep') return;

        if (decision === 'restore-saved') {
          if (!saved) return;
          editor.setCamera(saved);
          savedCameraRestoredRef.current = true;
          rememberFrame(viewport.width, viewport.height);
          return;
        }

        if (decision === 'focus-guide') {
          if (!focusDemoBoardGuide(editor)) return;
          rememberFrame(viewport.width, viewport.height);
          return;
        }

        rememberFrame(viewport.width, viewport.height);
      } finally {
        applying = false;
      }
    };

    apply();

    const unsubscribe = editor.store.listen((entry) => {
      if (!applying && isUserCameraMove(entry.source, Object.values(entry.changes.updated))) {
        userMovedCameraRef.current = true;
      }
      apply();
    });
    const container = editor.getContainer();
    const observer = new ResizeObserver(() => apply());
    observer.observe(container);
    const stop = window.setTimeout(() => {
      if (
        userMovedCameraRef.current ||
        savedCameraRestoredRef.current ||
        appliedInitialCameraRef.current
      ) {
        return;
      }
      const saved = getUserCameraRef.current();
      if (!saved) return;
      applying = true;
      editor.setCamera(saved);
      applying = false;
      savedCameraRestoredRef.current = true;
      appliedInitialCameraRef.current = true;
    }, 4000);

    return () => {
      window.clearTimeout(stop);
      observer.disconnect();
      unsubscribe();
    };
  }, [editor, status, hasDeepLink]);

  // Сохранение камеры при уходе: с вкладки, закрытии страницы или уходе с доски в приложении (без таймера — не дёргаем Document changed)
  useEffect(() => {
    if (!editor) return;
    const saveCameraIfNotFollowing = () => {
      // Ранний кадр до раскладки не записываем: иначе угол холста закрепляется как камера пользователя.
      if (!appliedInitialCameraRef.current && !userMovedCameraRef.current) return;
      if (!useFollowUserStore.getState().followingPresenceId) setUserCamera(editor.getCamera());
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') saveCameraIfNotFollowing();
    };
    const onPageHide = () => saveCameraIfNotFollowing();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      saveCameraIfNotFollowing(); // при размонтировании (навигация со страницы доски)
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [editor, setUserCamera]);

  // Слежение за ведущим. В презентации ученик может менять масштаб, не отпуская центр кадра.
  useFollowLeaderCamera(editor, store, followingPresenceId, allowPresentationZoom);

  // В режиме «Авто» синхронизируем isPenMode с текущим устройством при каждом pointerdown,
  // чтобы можно было переключаться между планшетом и мышью без смены настройки в меню.
  useEffect(() => {
    if (!editor) return;
    const container = editor.getContainer();
    const onPointerDown = (e: PointerEvent) => {
      if (useDrawStore.getState().inputMode !== 'auto') return;
      editor.updateInstanceState({ isPenMode: e.pointerType === 'pen' });
    };
    container.addEventListener('pointerdown', onPointerDown, { capture: true });
    return () => container.removeEventListener('pointerdown', onPointerDown, { capture: true });
  }, [editor]);

  // Подписка на изменение количества фигур на текущей странице (для дебаг-всплывашки)
  useEffect(() => {
    if (!editor || !showDebugInfo) return;
    const updateCount = () => setShapeCount(editor.getCurrentPageShapeIds().size);
    updateCount();
    const unsub = editor.store.listen(updateCount);
    return unsub;
  }, [editor, showDebugInfo]);

  useEffect(() => {
    if (!editor) return;

    editor.user.updateUserPreferences({ colorScheme: theme });
  }, [editor, theme]);

  useEffect(() => {
    if (!editor || !isBoardStoreReady(status) || didResetDrawScaleRef.current) return;
    didResetDrawScaleRef.current = true;
    resetInflatedDrawScale(editor);
  }, [editor, status]);

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'error') {
    const missing =
      boardError instanceof BoardProblem &&
      boardError.area === 'yjs-auth' &&
      boardError.details?.reason === 'YDoc not found';
    return (
      <div className="text-text-secondary flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
        {i18n.t(
          missing ? 'problem.missingDocument' : retryAuth ? 'problem.connection' : 'problem.board',
          { ns: 'board' },
        )}
        {retryAuth && (
          <button type="button" className="text-text-primary underline" onClick={retryAuth}>
            {i18n.t('problem.retry', { ns: 'board' })}
          </button>
        )}
      </div>
    );
  }

  return (
    <BoardChromeProvider toolbarVisible={!isReadonly}>
      <div
        id="whiteboard-container"
        data-testid="board-canvas"
        className="relative flex h-full w-full flex-col"
      >
        {/* z-0: stacking context — внутренние z-index draw/UI не выше @xipkg/modal (z-50) */}
        <div className="relative z-0 flex-1 overflow-hidden">
          {followingPresenceId && <FollowBanner />}
          <div className="absolute inset-0">
            <Draw
              colorScheme={theme}
              themes={BOARD_DRAW_THEMES}
              onMount={(editor) => {
                setEditor(editor);
                syncBoardMaxShapesPerPage(editor);
                editor.updateInstanceState({
                  isGridMode: true,
                  isDebugMode: false,
                });
                // Иначе при зуме < 100% карандаш масштабируется как 1/zoom и
                // даже XS становится очень толстым («невозможно писать»).
                editor.user.updateUserPreferences({ isDynamicSizeMode: false });
                resetInflatedDrawScale(editor);
                editor.sideEffects.registerBeforeCreateHandler('shape', (shape) => {
                  let next = shape;
                  if (shape.type === 'draw' && shape.props.scale !== 1) {
                    next = { ...shape, props: { ...shape.props, scale: 1 } };
                  }
                  if (shape.type === 'highlight' && shape.props.scale !== 1) {
                    next = { ...shape, props: { ...shape.props, scale: 1 } };
                  }
                  return applyDrawStrokeClosePreference(
                    next,
                    useBoardPreferencesStore.getState().autoCloseDrawShapes === true,
                  );
                });
                editor.sideEffects.registerBeforeChangeHandler('shape', (_, next) =>
                  applyDrawStrokeClosePreference(
                    next,
                    useBoardPreferencesStore.getState().autoCloseDrawShapes === true,
                  ),
                );

                const inputMode = useDrawStore.getState().inputMode;
                if (inputMode === 'pen') editor.updateInstanceState({ isPenMode: true });
                else if (inputMode === 'mouse') editor.updateInstanceState({ isPenMode: false });

                editor.sideEffects.registerBeforeChangeHandler('instance', (_, next) => {
                  const mode = useDrawStore.getState().inputMode;
                  if (mode === 'pen') return { ...next, isPenMode: true };
                  if (mode === 'mouse') return { ...next, isPenMode: false };
                  return next;
                });

                // Фильтр категорий ластика — только для локального стирания.
                // Remote-удаления из Yjs/Hocuspocus нельзя блокировать: иначе у ученика
                // останутся фигуры, которые репетитор уже стёр.
                editor.sideEffects.registerBeforeDeleteHandler('shape', (shape, source) => {
                  if (source !== 'user') return;
                  if (editor.getCurrentToolId() !== 'eraser') return;
                  if (!isShapeErasable(shape.type)) return false;
                });

                registerBoardAssetHygiene(editor);
                registerEmbedGuard(editor);

                editor.registerExternalContentHandler('files', async ({ files, point }) => {
                  const dropped = files.map(cloneDroppedFile);
                  const uploadToken = await waitForBoardUploadToken(tokenRef);
                  if (!uploadToken) {
                    console.error('Ошибка при загрузке файла: нет content token');
                    return;
                  }

                  for (let index = 0; index < dropped.length; index += 1) {
                    const file = dropped[index];
                    if (!file) continue;
                    const target = point
                      ? { x: point.x + index * 28, y: point.y + index * 28 }
                      : undefined;
                    try {
                      await insertAsset(editor, file, uploadToken, addToQueueRef.current, target);
                    } catch (error) {
                      console.error('Ошибка при загрузке файла:', error);
                    }
                  }
                });

                const win = window as unknown as {
                  getBoardSnapshot?: () => unknown;
                  showBoardImportOption?: () => void;
                  downloadBoardArchive?: (password: string) => Promise<unknown>;
                };
                win.getBoardSnapshot = () => {
                  const snapshot = buildBoardSnapshot(editor.store.allRecords());
                  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
                    type: 'application/json',
                  });
                  void saveBlob(blob, { fileName: `board-snapshot-${Date.now()}.json` });
                  return snapshot;
                };
                win.downloadBoardArchive = (password: string) =>
                  downloadBoardArchive({
                    password,
                    records: editor.store.allRecords(),
                    token: tokenRef.current,
                  });
                win.showBoardImportOption = () => {
                  window.dispatchEvent(new CustomEvent('showBoardImportJson'));
                };
                editor.setCameraOptions({ zoomSteps: BOARD_ZOOM_STEPS });

                const rememberInsertPoint = (info: { name: string }) => {
                  if (info.name !== 'pointer_down') return;
                  if (editor.getCurrentToolId() !== 'select') return;
                  const pagePoint = editor.inputs.getCurrentPagePoint();
                  if (editor.getShapeAtPoint(pagePoint)) return;
                  rememberBoardInsertPoint(pagePoint);
                };
                editor.on('event', rememberInsertPoint);
                const releaseToolPolicy = registerBoardToolPolicy(editor);
                return () => {
                  editor.off('event', rememberInsertPoint);
                  releaseToolPolicy();
                };
              }}
              store={store}
              tools={boardCustomTools}
              shapeUtils={boardCustomShapeUtils}
              overlayUtils={boardOverlayUtils}
              components={drawComponents}
              collaboratorCursorLayout={{
                badgeOffset: { x: 2, y: 4 },
                iconOffset: { x: -16, y: 2 },
              }}
              {...props}
              overrides={boardUiOverrides}
              {...({
                shortcutController,
              } as unknown as DrawProps)}
              textOptions={boardTextOptions}
            >
              <BoardCameraBridge />
              <Header />
              {!isReadonly && <Navbar token={token} />}
              <div
                className={`${boardPanelClass} absolute bottom-20 left-4 ${boardChromeZClass} flex p-1 sm:hidden`}
              >
                <UndoRedo />
              </div>
              <DrawZoomPanel />
              {showDebugInfo && editor && <BoardDebugBadge count={shapeCount} />}
            </Draw>
          </div>
        </div>
        <BoardToolLayer />
      </div>
    </BoardChromeProvider>
  );
};

function BoardDebugBadge({ count }: { count: number }) {
  const { t } = useTranslation('board');
  const chrome = useBoardChrome();

  return (
    <div
      className="pointer-events-none absolute rounded-md bg-black/70 px-2 py-1 font-mono text-xs text-white"
      style={
        chrome.mirrored
          ? { left: chrome.debugLeft, top: chrome.debugOffset }
          : { left: chrome.debugLeft, bottom: chrome.debugOffset }
      }
      aria-live="polite"
    >
      <div className="font-sans font-medium">{t('debug.title')}</div>
      {t('debug.elementsCount', { count })}
    </div>
  );
}
