import { expect, test, type Page } from '@playwright/test';
import { boardPath, mockBoardSession } from './fixtures/board';

async function openWithAuth(page: Page, reason: string, failures: number) {
  await mockBoardSession(page);
  const tokens: string[] = [];
  await page.route('**/materials/*/storage-item/', async (route) => {
    if (!tokens.length || route.request().method() !== 'GET') return route.fallback();
    await route.fulfill({
      json: { ydoc_id: 'e2e-ydoc', content_token: 'fresh-token' },
      headers: {
        'Access-Control-Allow-Origin': 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
      },
    });
  });
  const documents = new Set<string>();
  await page.routeWebSocket(/wss?:\/\/hocus\./, (socket) => {
    socket.onMessage((frame) => {
      if (typeof frame === 'string') return;
      // В фикстуре имя документа с идентификатором сессии короче 128 байт.
      // Копируем префикс Hocuspocus и отвечаем только на Auth (2).
      const offset = frame[0] + 1;
      if (frame[offset] !== 2) return;
      const prefix = frame.subarray(0, offset);
      documents.add(prefix.toString('hex'));
      tokens.push(frame.subarray(offset + 3, offset + 3 + frame[offset + 2]).toString());
      const denied = tokens.length <= failures;
      const message = Buffer.from(denied ? reason : 'read-write');
      socket.send(
        Buffer.concat([prefix, Buffer.from([2, denied ? 1 : 2, message.length]), message]),
      );
      // SyncStep2 с пустым обновлением Yjs.
      if (!denied) socket.send(Buffer.concat([prefix, Buffer.from([0, 1, 2, 0, 0])]));
    });
  });
  await page.goto(boardPath().split('?')[0], { waitUntil: 'domcontentloaded' });
  return { tokens, documents };
}

test('Доска — YDoc not found обновляет токен того же документа', async ({ page }) => {
  const { tokens, documents } = await openWithAuth(page, 'YDoc not found', 1);
  await expect(page.getByTestId('board-canvas')).toBeVisible({ timeout: 30000 });
  expect(tokens).toEqual(['e2e-token', 'fresh-token']);
  expect(documents.size).toBe(1);
});

test('Доска — после двух повторов Server Error пользователь может подключиться без перезагрузки', async ({
  page,
}) => {
  const { tokens, documents } = await openWithAuth(page, 'Server Error', 3);
  const retry = page.getByRole('button', { name: 'Попробовать снова' });
  await expect(retry).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('button', { name: 'Загрузить заново' })).toBeVisible();
  expect(tokens.length).toBe(3);
  await retry.click();
  await expect(page.getByTestId('board-canvas')).toBeVisible();
  expect(tokens.length).toBe(4);
  expect(documents.size).toBe(1);
});
