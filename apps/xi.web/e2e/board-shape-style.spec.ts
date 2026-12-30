import { expect, test, type Page } from '@playwright/test';
import { openBoard } from './fixtures/board';
import { exposeEditor, getArrowEnds, getShapes, withEditor } from './fixtures/boardEditor';

test.use({ viewport: { width: 1600, height: 1000 } });

const FIRST = 'shape:first';
const SECOND = 'shape:second';
const ARROW = 'shape:arrow';
const GEO = '.dr-shape[data-shape-type="xi-geo"]';

type SeedEditor = {
  createShapes(shapes: object[]): void;
  createBindings(bindings: object[]): void;
  select(id: string): void;
  setCamera(camera: object): void;
};

const richText = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

/** Две подписанные фигуры, соединённые стрелкой. Первая выделена. */
async function openSeededBoard(page: Page, props: object = {}) {
  await openBoard(page);
  await exposeEditor(page);
  await withEditor(
    page,
    (testEditor, arg) => {
      const editor = testEditor as unknown as SeedEditor;
      editor.createShapes(arg!.shapes);
      editor.createBindings(arg!.bindings);
      editor.setCamera({ x: 500, y: 300, z: 1 });
      editor.select(arg!.selected);
    },
    {
      selected: FIRST,
      shapes: [
        {
          id: FIRST,
          type: 'xi-geo',
          x: 0,
          y: 0,
          props: {
            geo: 'rectangle',
            w: 180,
            h: 100,
            size: 's',
            richText: richText('Text'),
            ...props,
          },
        },
        { id: SECOND, type: 'xi-geo', x: 400, y: 0, props: { geo: 'rectangle', w: 180, h: 100 } },
        { id: ARROW, type: 'arrow', x: 0, y: 0, props: { kind: 'elbow' } },
      ],
      bindings: (['start', 'end'] as const).map((terminal) => ({
        type: 'arrow',
        fromId: ARROW,
        toId: terminal === 'start' ? FIRST : SECOND,
        props: {
          terminal,
          normalizedAnchor: { x: 0.5, y: 0.5 },
          isPrecise: false,
          isExact: false,
          snap: 'none',
        },
      })),
    },
  );
}

const getFirst = async (page: Page) =>
  (await getShapes(page)).find(({ id }) => id === FIRST)!.props;

const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');

test.describe('Доска — вид фигуры', () => {
  test('смена типа сохраняет текст, оформление и стрелки', async ({ page }) => {
    await openSeededBoard(page, { borderColor: 'red' });
    const before = await getFirst(page);
    const ends = await getArrowEnds(page, ARROW);

    for (const [option, geo] of [
      ['diamond', 'diamond'],
      ['flow-database', 'cylinder'],
      ['circle', 'ellipse'],
    ]) {
      await page.getByTitle('Сменить фигуру', { exact: true }).click();
      await page.locator(`[data-geo-option="${option}"]`).click();
      await expect.poll(async () => (await getFirst(page)).geo).toBe(geo);
      const after = await getFirst(page);
      expect(after.richText).toEqual(before.richText);
      expect(after.borderColor).toBe('red');
      expect(await getArrowEnds(page, ARROW)).toEqual(ends);
    }

    const circle = await getFirst(page);
    expect(circle.w).toBe(circle.h);
    await undo(page);
    expect(await getFirst(page)).toMatchObject({ geo: 'cylinder', w: 180, h: 100 });
  });

  test('длинный текст помещается в новую фигуру', async ({ page }) => {
    await openSeededBoard(page, { h: 60, richText: richText('Long text of the shape '.repeat(3)) });
    const before = await getFirst(page);
    await page.getByTitle('Сменить фигуру', { exact: true }).click();
    await page.locator('[data-geo-option="diamond"]').click();
    await expect.poll(async () => (await getFirst(page)).geo).toBe('diamond');
    // Области текста в ромбе меньше, поэтому он вырастает
    const after = await getFirst(page);
    expect(Number(after.growY)).toBeGreaterThan(Number(before.growY));
  });

  test('цвет заливки и цвет текста меняются независимо', async ({ page }) => {
    await openSeededBoard(page, { fill: 'none', color: 'white' });
    const label = page.locator(`${GEO} .dr-rich-text`).first();
    const getTextColor = () => label.evaluate((element) => getComputedStyle(element).color);
    const dark = await getTextColor();

    // Без заливки выбор цвета включает её
    await page.getByTitle('Цвет заливки', { exact: true }).click();
    await page.getByLabel('Color bg-brand-80').click();
    expect(await getFirst(page)).toMatchObject({
      color: 'blue',
      fill: 'semi',
      labelColor: 'black',
    });
    expect(await getTextColor()).toBe(dark);
    await page.getByTitle('Сплошная', { exact: true }).click();
    await expect.poll(getTextColor).not.toBe(dark);
    await page.getByTitle('Цвет заливки', { exact: true }).click();

    await page.getByTitle('Цвет текста', { exact: true }).click();
    await page.getByLabel('Color bg-yellow-100').click();
    expect(await getFirst(page)).toMatchObject({
      color: 'blue',
      fill: 'solid',
      labelColor: 'yellow',
    });
    await page.getByTitle('Цвет текста', { exact: true }).click();

    await undo(page);
    expect(await getFirst(page)).toMatchObject({ fill: 'solid', labelColor: 'black' });
    await undo(page);
    expect(await getFirst(page)).toMatchObject({ color: 'blue', fill: 'semi' });
    await undo(page);
    expect(await getFirst(page)).toMatchObject({ color: 'white', fill: 'none' });
  });

  test('подложку под текстом можно перекрасить и убрать', async ({ page }) => {
    await openSeededBoard(page);
    const mark = page.locator(`${GEO} mark`);
    await page.getByTitle('Форматирование текста').click();
    await page.locator('[data-text-highlight-trigger]').click();
    await expect(mark).toHaveCount(1);

    const menu = page.locator('[data-text-highlight-menu]');
    await menu.getByLabel('Color bg-gray-100').click();
    await expect(mark).toHaveAttribute('data-color', 'black');
    const colors = await mark.evaluate((element) => {
      const { color, backgroundColor } = getComputedStyle(element);
      return { color, backgroundColor };
    });
    expect(colors.color).not.toBe(colors.backgroundColor);

    await page.locator('[data-text-highlight-remove]').click();
    await expect(mark).toHaveCount(0);
  });
});
