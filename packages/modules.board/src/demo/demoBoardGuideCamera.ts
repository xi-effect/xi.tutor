import type { DrShapeId, Editor } from '@ibodr/draw';

/** Блок «Добро пожаловать» на демонстрационной доске. */
export const DEMO_BOARD_GUIDE_SHAPE_IDS = [
  'shape:kDo0o5bDzKUV83aEpdlC3',
  'shape:im4Pi75pgyOMDBMOieqje',
  'shape:zfs5uQL_IyvvD7dSDIMe4',
  'shape:ZEJgyBno7tdI2a-EfGNvU',
  'shape:lwal0XvOLE_5jEdpoK5mg',
  'shape:z_HgL1hW0ZDweyFFjir3o',
  'shape:YWpNrf4EMhggKonReHZFv',
  'shape:G3x27-N9NZDqqwKkJUUOA',
  'shape:PwXE-ve4qNwVC1au11b_D',
  'shape:QjMMSg6YJuWkNzub5Dhkf',
  'shape:omtKopiY7j3erwFarpo6L',
  'shape:W-FMSubASZNj-5wOqWbv8',
  'shape:okdacN_lnH-4-pMlPrZDP',
] as const;

export const DEMO_BOARD_GUIDE_ZOOM = 0.45;

export type GuideCamera = { x: number; y: number; z: number };

export const cameraCenteredOnBounds = (
  bounds: { x: number; y: number; w: number; h: number },
  viewport: { w: number; h: number },
  zoom: number,
): GuideCamera => ({
  // Та же формула, что у editor.zoomToBounds: центр bounds в центре экрана.
  x: -bounds.x + (viewport.w - bounds.w * zoom) / 2 / zoom,
  y: -bounds.y + (viewport.h - bounds.h * zoom) / 2 / zoom,
  z: zoom,
});

export const MIN_GUIDE_VIEWPORT = 320;
export const GUIDE_CAMERA_LAYOUT_EPSILON = 24;
export const GUIDE_CAMERA_SETTLE_MS = 2500;

/** Сдвиг меньше этого — служебный толчок камеры, не жест пользователя. */
const USER_CAMERA_MOVE_EPSILON = 0.5;
const USER_CAMERA_ZOOM_EPSILON = 0.001;

export const camerasNear = (a: GuideCamera, b: GuideCamera): boolean =>
  Math.abs(a.x - b.x) < USER_CAMERA_MOVE_EPSILON &&
  Math.abs(a.y - b.y) < USER_CAMERA_MOVE_EPSILON &&
  Math.abs(a.z - b.z) < USER_CAMERA_ZOOM_EPSILON;

type CameraSnapshot = { typeName?: string; x?: number; y?: number; z?: number };

/** Пользователь сам сдвинул камеру. Удалённая гидрация и микродвижение сюда не входят. */
export const isUserCameraMove = (
  source: 'user' | 'remote',
  updated: ReadonlyArray<readonly [CameraSnapshot, CameraSnapshot]>,
): boolean => {
  if (source !== 'user') return false;
  return updated.some(([from, to]) => {
    if (to.typeName !== 'camera') return false;
    if (
      typeof from.x !== 'number' ||
      typeof from.y !== 'number' ||
      typeof from.z !== 'number' ||
      typeof to.x !== 'number' ||
      typeof to.y !== 'number' ||
      typeof to.z !== 'number'
    ) {
      return false;
    }
    return !camerasNear(from as GuideCamera, to as GuideCamera);
  });
};

export type InitialCameraDecision = 'wait' | 'keep' | 'restore-saved' | 'focus-guide' | 'done';

/**
 * Первый заход на демодоску показывает приветственный блок.
 * После сдвига камеры и на следующих заходах возвращаем позицию пользователя.
 */
export const decideInitialBoardCamera = (input: {
  viewport: { w: number; h: number };
  hasSavedCamera: boolean;
  savedRestored: boolean;
  userMoved: boolean;
  hasGuide: boolean;
  pageHasShapes: boolean;
  framed: { w: number; h: number };
  elapsedMs: number;
  placed: boolean;
}): InitialCameraDecision => {
  if (input.userMoved || input.savedRestored) return 'keep';

  const viewportReady =
    input.viewport.w >= MIN_GUIDE_VIEWPORT && input.viewport.h >= MIN_GUIDE_VIEWPORT;
  if (!viewportReady) return 'wait';

  if (input.hasSavedCamera) return 'restore-saved';

  const layoutChanged =
    Math.abs(input.viewport.w - input.framed.w) > GUIDE_CAMERA_LAYOUT_EPSILON ||
    Math.abs(input.viewport.h - input.framed.h) > GUIDE_CAMERA_LAYOUT_EPSILON;

  if (input.placed && !layoutChanged) return 'keep';
  if (input.placed && input.elapsedMs > GUIDE_CAMERA_SETTLE_MS) return 'keep';
  if (input.hasGuide) return 'focus-guide';
  if (!input.pageHasShapes) return 'wait';
  return 'done';
};

export const hasDemoBoardGuide = (editor: Editor): boolean =>
  DEMO_BOARD_GUIDE_SHAPE_IDS.some((id) => editor.getShape(id as DrShapeId));

/** Ставит камеру по центру приветственного блока демодоски. */
export const focusDemoBoardGuide = (editor: Editor): boolean => {
  const viewport = editor.getViewportScreenBounds();
  if (viewport.width < MIN_GUIDE_VIEWPORT || viewport.height < MIN_GUIDE_VIEWPORT) return false;

  const ids = DEMO_BOARD_GUIDE_SHAPE_IDS.filter((id) =>
    editor.getShape(id as DrShapeId),
  ) as DrShapeId[];
  if (!ids.length) return false;

  let bounds = editor.getShapePageBounds(ids[0]);
  if (!bounds) return false;
  for (let index = 1; index < ids.length; index += 1) {
    const next = editor.getShapePageBounds(ids[index]);
    if (next) bounds = bounds.union(next);
  }

  editor.setCamera(
    cameraCenteredOnBounds(
      bounds,
      { w: viewport.width, h: viewport.height },
      DEMO_BOARD_GUIDE_ZOOM,
    ),
  );
  return true;
};
