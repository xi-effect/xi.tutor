import type { Page } from '@playwright/test';

/** Часть API редактора, которой пользуются тесты. */
type TestShape = {
  id: string;
  type: string;
  props: Record<string, unknown>;
};

type TestBinding = {
  fromId: string;
  toId: string;
  props: { terminal: 'start' | 'end'; isPrecise: boolean; isExact: boolean; snap: string };
};

type TestPoint = { x: number; y: number };
type TestBounds = { x: number; y: number; w: number; h: number; center: TestPoint };

type TestEditor = {
  getPath(): string;
  getZoomLevel(): number;
  getCurrentPageShapes(): TestShape[];
  getSelectedShapeIds(): string[];
  getShape(id: string): TestShape | undefined;
  getShapePageBounds(id: string): TestBounds;
  getShapePageTransform(id: string): { applyToPoint(point: TestPoint): TestPoint };
  getShapeGeometry(id: string): { bounds: TestBounds; children?: { bounds: TestBounds }[] };
  getBindingsInvolvingShape(id: string, type: string): TestBinding[];
  pageToScreen(point: TestPoint): TestPoint;
};

export type Side = 'top' | 'right' | 'bottom' | 'left' | 'center';

/** Отступ точки соединения от фигуры в пикселях экрана. Совпадает с настройкой в @ibodr/draw. */
const CONNECTION_POINT_OFFSET = 22;

/** Редактор не выставлен в window: находим его в пропсах компонентов над канвасом. */
export async function exposeEditor(page: Page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.dr-canvas');
    const fiberKey = canvas && Object.keys(canvas).find((key) => key.startsWith('__reactFiber$'));
    if (!canvas || !fiberKey) return false;

    type Fiber = { memoizedProps: Record<string, unknown> | null; return: Fiber | null };
    let fiber: Fiber | null = (canvas as unknown as Record<string, Fiber>)[fiberKey];
    while (fiber) {
      const value = fiber.memoizedProps?.value as { getCurrentPageShapes?: unknown } | undefined;
      if (typeof value?.getCurrentPageShapes === 'function') {
        (window as unknown as { testEditor: unknown }).testEditor = value;
        return true;
      }
      fiber = fiber.return;
    }
    return false;
  });
}

export function withEditor<Arg, Result>(
  page: Page,
  run: (editor: TestEditor, arg: Arg) => Result,
  arg?: Arg,
): Promise<Result> {
  return page.evaluate(
    ([source, value]) => {
      const { testEditor } = window as unknown as { testEditor: TestEditor };
      return new Function('editor', 'arg', `return (${source})(editor, arg)`)(testEditor, value);
    },
    [run.toString(), arg] as const,
  );
}

export const getShapes = (page: Page, type?: string) =>
  withEditor(
    page,
    (editor, wanted) =>
      editor
        .getCurrentPageShapes()
        .filter((shape) => !wanted || shape.type === wanted)
        .map(({ id, type: shapeType, props }) => ({ id, type: shapeType, props })),
    type,
  );

export const getSelectedId = (page: Page) =>
  withEditor(page, (editor) => editor.getSelectedShapeIds()[0]);

export const getPath = (page: Page) => withEditor(page, (editor) => editor.getPath());

/** Куда ведёт стрелка: id объектов на её концах. */
export const getArrowEnds = (page: Page, arrowId: string) =>
  withEditor(
    page,
    (editor, id) => {
      const bindings = editor.getBindingsInvolvingShape(id as string, 'arrow');
      const find = (terminal: string) =>
        bindings.find((binding) => binding.fromId === id && binding.props.terminal === terminal);
      return {
        start: find('start')?.toId ?? null,
        end: find('end')?.toId ?? null,
        startProps: find('start')?.props,
        endProps: find('end')?.props,
      };
    },
    arrowId,
  );

/** Точка на экране: центр стороны фигуры, при `offset` — точка соединения рядом с ней. */
export const getSidePoint = (page: Page, id: string, side: Side, offset = 0) =>
  withEditor(
    page,
    (editor, arg) => {
      const { x, y, w, h, center } = editor.getShapePageBounds(arg!.id);
      const gap = arg!.offset / editor.getZoomLevel();
      const points = {
        top: { x: center.x, y: y - gap },
        bottom: { x: center.x, y: y + h + gap },
        left: { x: x - gap, y: center.y },
        right: { x: x + w + gap, y: center.y },
        center: { x: center.x, y: center.y },
      };
      const point = editor.pageToScreen(points[arg!.side]);
      return { x: point.x, y: point.y };
    },
    { id, side, offset },
  );

export const getConnectionPoint = (page: Page, id: string, side: Side) =>
  getSidePoint(page, id, side, CONNECTION_POINT_OFFSET);

export async function drag(page: Page, from: TestPoint, to: TestPoint) {
  await page.mouse.move(from.x, from.y, { steps: 3 });
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.waitForTimeout(100);
  await page.mouse.up();
}
