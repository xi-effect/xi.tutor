import { expect, test, type Page } from '@playwright/test';
import { E2E_YDOC_ID, openBoard } from './fixtures/board';
import { createHocuspocusServer } from './fixtures/hocuspocus';
import {
  drag,
  exposeEditor,
  getArrowEnds,
  getConnectionPoint,
  getPath,
  getSelectedId,
  getShapes,
  getSidePoint,
  withEditor,
  type Side,
} from './fixtures/boardEditor';

test.use({ viewport: { width: 1600, height: 1000 } });

const SHOTS = process.env.E2E_SHOTS;

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');

async function openDiagramBoard(page: Page, mocks?: Parameters<typeof openBoard>[1]) {
  await openBoard(page, mocks);
  await exposeEditor(page);
}

async function createFirstShape(page: Page, title: string, x: number, y: number) {
  await page.locator('[data-board-tool="geo"]').first().click();
  await page.getByTitle(title, { exact: true }).click();
  await page.mouse.click(x, y);
  await expect.poll(async () => (await getShapes(page, 'xi-geo')).length).toBe(1);
  return getSelectedId(page);
}

async function clickPoint(page: Page, id: string, side: Side) {
  const point = await getConnectionPoint(page, id, side);
  await page.mouse.move(point.x, point.y, { steps: 3 });
  await page.waitForTimeout(80);
  await page.mouse.down();
  await page.mouse.up();
}

/** Тянет связь из точки фигуры в пустое место и выбирает следующий объект. */
async function connectNew(
  page: Page,
  id: string,
  side: Side,
  delta: { x: number; y: number },
  choice: string,
  text: string,
) {
  const from = await getConnectionPoint(page, id, side);
  await drag(page, from, { x: from.x + delta.x, y: from.y + delta.y });
  await page.locator(`[data-connected-shape="${choice}"]`).click();
  await expect.poll(() => getPath(page)).toBe('select.editing_shape');
  await page.waitForTimeout(150);
  await page.keyboard.type(text);
  const created = await getSelectedId(page);
  await page.keyboard.press('Escape');
  return created;
}

async function findArrow(page: Page, start: string, end: string) {
  for (const { id } of await getShapes(page, 'arrow')) {
    const ends = await getArrowEnds(page, id);
    if (ends.start === start && ends.end === end) return id;
  }
  throw new Error('Стрелка не найдена');
}

const getText = (page: Page, id: string) =>
  withEditor(page, (editor, arg) => JSON.stringify(editor.getShape(arg as string)?.props), id);

test.describe('Доска — диаграммы', () => {
  test('строит блок-схему из одной фигуры, не возвращаясь к тулбару', async ({ page }) => {
    await openDiagramBoard(page);
    const start = await createFirstShape(page, 'Начало или конец', 480, 260);
    await page.keyboard.type('Start', { delay: 60 });
    await expect.poll(() => getText(page, start)).toContain('Start');
    await page.keyboard.press('Escape');

    const input = await connectNew(page, start, 'right', { x: 110, y: 0 }, 'rhombus', 'Ввод');
    const check = await connectNew(page, input, 'right', { x: 110, y: 0 }, 'diamond', 'Верно?');
    const yes = await connectNew(page, check, 'right', { x: 130, y: 0 }, 'rectangle', 'Сохранить');
    const checkCenter = await getSidePoint(page, check, 'center');
    await page.mouse.click(checkCenter.x, checkCenter.y);
    const no = await connectNew(page, check, 'bottom', { x: 0, y: 130 }, 'note', 'Исправить');
    await shot(page, '20-flowchart');

    // Ветка возвращается к вводу: перетаскивание точки на существующий объект
    const noCenter = await getSidePoint(page, no, 'center');
    await page.mouse.click(noCenter.x, noCenter.y);
    await drag(
      page,
      await getConnectionPoint(page, no, 'left'),
      await getSidePoint(page, input, 'center'),
    );
    const back = await findArrow(page, no, input);

    // Подпись двойным щелчком по самой стрелке
    const yesArrow = await findArrow(page, check, yes);
    const middle = await getSidePoint(page, yesArrow, 'center');
    await page.mouse.dblclick(middle.x, middle.y);
    await expect.poll(() => getPath(page)).toBe('select.editing_shape');
    await page.waitForTimeout(150);
    await page.keyboard.type('да');
    await page.keyboard.press('Escape');
    expect(await getText(page, yesArrow)).toContain('да');
    await shot(page, '21-labels');

    // Перемещение фигуры не рвёт связи
    const from = await getSidePoint(page, check, 'center');
    await page.keyboard.press('Escape');
    await drag(page, from, { x: from.x + 40, y: from.y + 90 });
    expect(await getArrowEnds(page, yesArrow)).toMatchObject({ start: check, end: yes });
    expect(await getArrowEnds(page, back)).toMatchObject({ start: no, end: input });
    await shot(page, '22-moved');

    expect(await getShapes(page, 'arrow')).toHaveLength(5);
  });

  test('щелчок по точке создаёт пару, один Undo её убирает', async ({ page }) => {
    await openDiagramBoard(page);
    const first = await createFirstShape(page, 'Процесс', 600, 400);
    await clickPoint(page, first, 'right');
    await expect.poll(async () => (await getShapes(page)).length).toBe(3);
    await expect.poll(() => getPath(page)).toBe('select.editing_shape');
    await page.keyboard.press('Escape');

    await undo(page);
    await expect.poll(async () => (await getShapes(page)).length).toBe(1);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect.poll(async () => (await getShapes(page)).length).toBe(3);
  });

  test('Escape закрывает меню и ничего не создаёт', async ({ page }) => {
    await openDiagramBoard(page);
    const first = await createFirstShape(page, 'Процесс', 600, 400);
    const from = await getConnectionPoint(page, first, 'right');
    await drag(page, from, { x: from.x + 150, y: from.y });
    await expect(page.getByRole('menu', { name: 'Следующий объект' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu', { name: 'Следующий объект' })).toBeHidden();
    expect(await getShapes(page)).toHaveLength(1);
  });

  test('связывает стикеры и создаёт соседний без стрелки через Alt', async ({ page }) => {
    await openDiagramBoard(page);
    await page.locator('[data-board-tool="sticker"]').first().click();
    await page.mouse.click(560, 420);
    await expect.poll(async () => (await getShapes(page, 'note')).length).toBe(1);
    const [{ id: first, props }] = await getShapes(page, 'note');
    await page.waitForTimeout(200);
    await page.keyboard.type('Идея');

    await clickPoint(page, first, 'right');
    await expect.poll(async () => (await getShapes(page, 'note')).length).toBe(2);
    await page.waitForTimeout(150);
    await page.keyboard.type('Развитие');
    const second = await getSelectedId(page);
    const notes = await getShapes(page, 'note');
    expect(notes.every((note) => note.props.color === props.color)).toBe(true);
    expect(await getShapes(page, 'arrow')).toHaveLength(1);

    await page.keyboard.press('Escape');
    await page.keyboard.down('Alt');
    await clickPoint(page, second, 'right');
    await page.keyboard.up('Alt');
    await expect.poll(async () => (await getShapes(page, 'note')).length).toBe(3);
    expect(await getShapes(page, 'arrow')).toHaveLength(1);
    await shot(page, '30-stickers');
  });

  test('меняет форму, наконечники и направление выделенной стрелки', async ({ page }) => {
    await openDiagramBoard(page);
    const first = await createFirstShape(page, 'Процесс', 560, 400);
    const second = await connectNew(page, first, 'right', { x: 220, y: 0 }, 'ellipse', 'A');
    const arrow = await findArrow(page, first, second);
    const getArrow = async () => (await getShapes(page, 'arrow'))[0].props;
    const middle = await getSidePoint(page, arrow, 'center');
    await page.mouse.click(middle.x, middle.y);
    expect(await getSelectedId(page)).toBe(arrow);
    await shot(page, '40-panel');

    await page.getByRole('button', { name: 'Форма линии' }).click();
    await shot(page, '41-shape-menu');
    await page.getByRole('menuitem', { name: 'Изогнутая' }).click();
    await expect.poll(async () => (await getArrow()).kind).toBe('arc');
    expect((await getArrow()).bend).not.toBe(0);
    await shot(page, '42-curved');

    await page.getByRole('button', { name: 'Начало', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Точка' }).click();
    await expect.poll(async () => (await getArrow()).arrowheadStart).toBe('dot');
    await page.getByRole('button', { name: 'Поменять направление' }).click();
    expect(await getArrow()).toMatchObject({ arrowheadStart: 'arrow', arrowheadEnd: 'dot' });
    expect(await getArrowEnds(page, arrow)).toMatchObject({ start: first, end: second });
    await shot(page, '43-heads');
  });

  test('указывает стрелкой на точку внутри изображения', async ({ page }) => {
    const fileId = '22222222-2222-4222-8222-222222222222';
    await openDiagramBoard(page, {
      prepare: () =>
        page.route(`**/content-service/files/${fileId}/**`, (route) =>
          route.fulfill({
            contentType: 'image/svg+xml',
            headers: {
              'Access-Control-Allow-Origin': new URL(page.url() || 'http://localhost').origin,
              'Access-Control-Allow-Credentials': 'true',
            },
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#fff"/><text x="50" y="95" font-size="34">E = mc²</text><text x="220" y="230" font-size="34">F = ma</text></svg>',
          }),
        ),
    });
    const [from, formula] = await withEditor(
      page,
      (editor, src) => {
        const api = editor as unknown as {
          createAssets(assets: unknown[]): void;
          createShapes(shapes: unknown[]): void;
          selectNone(): void;
        };
        api.createAssets([
          {
            id: 'asset:page',
            typeName: 'asset',
            type: 'image',
            meta: {},
            props: {
              name: 'page',
              src,
              w: 400,
              h: 300,
              mimeType: 'image/svg+xml',
              isAnimated: false,
            },
          },
        ]);
        api.createShapes([
          {
            id: 'shape:page',
            type: 'image',
            x: 560,
            y: 150,
            props: { assetId: 'asset:page', w: 400, h: 300 },
          },
          { id: 'shape:hint', type: 'note', x: 160, y: 200, props: { color: 'yellow' } },
        ]);
        api.selectNone();
        return [
          { x: 260, y: 300 },
          { x: 660, y: 235 },
        ].map((point) => {
          const { x, y } = editor.pageToScreen(point);
          return { x, y };
        });
      },
      fileId,
    );

    await page.locator('[data-board-tool="arrow"]').first().click();
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(formula.x, formula.y, { steps: 10 });
    // Пауза на месте отличает «на эту точку» от «на весь объект»
    await page.waitForTimeout(700);
    await page.mouse.up();

    const [{ id }] = await getShapes(page, 'arrow');
    const ends = await getArrowEnds(page, id);
    expect(ends).toMatchObject({ start: 'shape:hint', end: 'shape:page' });
    expect(ends.startProps?.isPrecise).toBe(false);
    expect(ends.endProps).toMatchObject({ isPrecise: true, isExact: true });
    await shot(page, '60-image');
  });

  test('связи видит второй участник, и они остаются после повторного открытия', async ({
    page,
    browser,
  }) => {
    // Доска открывается трижды
    test.slow();
    const server = createHocuspocusServer();
    await openDiagramBoard(page, { collaboration: (target) => server.connect(target) });
    const first = await createFirstShape(page, 'Процесс', 560, 400);
    const second = await connectNew(page, first, 'right', { x: 160, y: 0 }, 'diamond', 'Ok?');
    const arrow = await findArrow(page, first, second);
    const expected = await getArrowEnds(page, arrow);

    // Предпросмотр остаётся локальным и в общий документ не попадает
    const getShared = () => JSON.stringify(server.doc.getArray(`tl_${E2E_YDOC_ID}`).toJSON());
    await expect.poll(getShared).toContain(arrow);
    const hover = await getConnectionPoint(page, first, 'bottom');
    const center = await getSidePoint(page, first, 'center');
    await page.mouse.click(center.x, center.y);
    await page.waitForTimeout(500);
    const beforeHover = getShared();
    await page.mouse.move(hover.x, hover.y, { steps: 3 });
    await page.waitForTimeout(500);
    expect(getShared()).toBe(beforeHover);

    const student = await (await browser.newContext({ locale: 'ru-RU' })).newPage();
    await openDiagramBoard(student, {
      collaboration: (target) => server.connect(target, 'readonly'),
    });
    await expect.poll(async () => (await getShapes(student)).length).toBe(3);
    expect(await getArrowEnds(student, arrow)).toEqual(expected);

    // С правами на просмотр точка соединения ничего не создаёт
    const studentCenter = await getSidePoint(student, first, 'center');
    await student.mouse.click(studentCenter.x, studentCenter.y);
    await clickPoint(student, first, 'bottom');
    await student.waitForTimeout(300);
    expect(await getShapes(student)).toHaveLength(3);

    // Перемещение у первого участника доходит до второго вместе с привязками
    await page.keyboard.press('Escape');
    await drag(page, center, { x: center.x, y: center.y + 120 });
    const getPageY = (target: Page) =>
      withEditor(target, (editor, id) => editor.getShapePageBounds(id as string).y, first);
    const moved = await getSidePoint(page, first, 'center');
    expect(moved.y).toBeGreaterThan(center.y + 60);
    const movedY = await getPageY(page);
    await expect.poll(() => getPageY(student)).toBeCloseTo(movedY, 1);
    expect(await getArrowEnds(student, arrow)).toEqual(expected);
    await student.context().close();

    const reopened = await (await browser.newContext({ locale: 'ru-RU' })).newPage();
    await openDiagramBoard(reopened, { collaboration: (target) => server.connect(target) });
    await expect.poll(async () => (await getShapes(reopened)).length).toBe(3);
    expect(await getArrowEnds(reopened, arrow)).toEqual(expected);
    await reopened.context().close();
  });
});
