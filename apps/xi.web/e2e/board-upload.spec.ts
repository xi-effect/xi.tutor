import { expect, test, type Page } from '@playwright/test';
import { mockContentFileUploads, openBoard } from './fixtures/board';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function pickBoardFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.locator('[data-board-tool="asset"]').first().click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('[data-umami-event="board-asset-from-computer"]').click();
  const chooser = await chooserPromise;
  await chooser.setFiles(file);
}

test.describe('Доска — загрузка файлов', () => {
  test('отправляет png на generic POST /content-service/files/', async ({ page }) => {
    await openBoard(page);
    const uploaded = await mockContentFileUploads(page);

    const kindSpecific: string[] = [];
    await page.route('**/file-kinds/**/files/', async (route) => {
      if (route.request().method() === 'POST') {
        kindSpecific.push(route.request().url());
      }
      await route.fallback();
    });

    await pickBoardFile(page, {
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: PNG_1X1,
    });

    await expect.poll(() => uploaded.length).toBeGreaterThan(0);
    expect(uploaded[0]?.url).toMatch(/\/content-service\/files\/?(\?.*)?$/);
    expect(uploaded[0]?.url).not.toContain('/file-kinds/');
    expect(kindSpecific).toEqual([]);
  });

  test('читает PDF локальным worker и отправляет на общий endpoint', async ({ page }) => {
    const pdf = await page.pdf();
    const workers: string[] = [];
    page.on('worker', (worker) => workers.push(worker.url()));
    await page.route('https://unpkg.com/**', (route) => route.abort());
    await openBoard(page);
    const uploaded = await mockContentFileUploads(page);

    await page.route(
      '**/content-service/files/11111111-1111-4111-8111-111111111111**',
      async (route) => {
        if (route.request().method() !== 'GET') return route.fallback();
        await route.fulfill({
          contentType: 'application/pdf',
          body: pdf,
          headers: {
            'Access-Control-Allow-Origin': new URL(page.url()).origin,
            'Access-Control-Allow-Credentials': 'true',
          },
        });
      },
    );
    await pickBoardFile(page, {
      name: 'notes.pdf',
      mimeType: 'application/pdf',
      buffer: pdf,
    });

    await expect.poll(() => uploaded.length).toBeGreaterThan(0);
    expect(uploaded[0]?.url).toContain('/content-service/files/');
    await expect(
      page.locator('.dr-shape[data-shape-type="pdf"] img[src^="blob:"]').first(),
    ).toBeVisible();
    expect(
      workers.some(
        (url) => url.startsWith(new URL(page.url()).origin + '/') && url.includes('pdf.worker'),
      ),
    ).toBe(true);
  });

  test('отправляет pptx с octet-stream на generic ручку', async ({ page }) => {
    await openBoard(page);
    const uploaded = await mockContentFileUploads(page);

    await pickBoardFile(page, {
      name: 'deck.pptx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('PK\u0003\u0004'),
    });

    await expect.poll(() => uploaded.length).toBeGreaterThan(0);
    expect(uploaded[0]?.url).toContain('/content-service/files/');
  });
});
