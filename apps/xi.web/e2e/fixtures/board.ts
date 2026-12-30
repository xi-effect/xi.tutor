import type { Page, Route } from '@playwright/test';
import { mockAuthenticatedSession, mockNoise } from './apiMocks';
import { mockUser } from './mockUser';

export const BOARD_SOCKET = /^wss?:\/\/(?:hocus|api)\.sovlium\.ru\//;

const BACKEND = 'https://api.sovlium.ru';

export const E2E_YDOC_ID = 'e2e-ydoc';

const E2E_BOARD = {
  classroomId: 'e2e-classroom',
  boardId: 'e2e-board',
  name: 'E2E доска',
};

async function fulfillJson(route: Route, status: number, body: unknown) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'Access-Control-Allow-Origin': new URL(process.env.E2E_BASE_URL ?? 'http://localhost:5173')
        .origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type,x-content-token',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    },
    body: JSON.stringify(body),
  });
}

async function fulfillCorsPreflight(route: Route) {
  await route.fulfill({
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': new URL(process.env.E2E_BASE_URL ?? 'http://localhost:5173')
        .origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type,x-content-token',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    },
  });
}

const mockMaterial = {
  id: 'e2e-board',
  name: E2E_BOARD.name,
  content_kind: 'board',
  updated_at: '2026-01-01T00:00:00Z',
  access_kind: 'classroom',
};

type BoardMocks = {
  /** Сервер совместной работы. Без него доска работает без сети. */
  collaboration?: (page: Page) => Promise<void>;
  /** Моки поверх стандартных. */
  prepare?: (page: Page) => Promise<void>;
};

export async function mockBoardSession(page: Page, { collaboration }: BoardMocks = {}) {
  await mockNoise(page);
  await mockAuthenticatedSession(
    page,
    mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' }),
  );

  if (collaboration) await collaboration(page);
  else await page.routeWebSocket(BOARD_SOCKET, (socket) => socket.close());

  await page.route(`${BACKEND}/api/protected/**`, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await fulfillCorsPreflight(route);
      return;
    }

    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/users/current/home/')) {
      await route.fallback();
      return;
    }

    if (url.includes('/materials/') && url.includes('/storage-item/')) {
      await fulfillJson(route, 200, {
        ydoc_id: E2E_YDOC_ID,
        content_token: 'e2e-token',
      });
      return;
    }

    if (url.includes('/materials/') && method === 'GET') {
      await fulfillJson(route, 200, mockMaterial);
      return;
    }

    if (url.includes('/materials/') && (method === 'PATCH' || method === 'PUT')) {
      await fulfillJson(route, 200, mockMaterial);
      return;
    }

    if (url.includes('/classrooms')) {
      await fulfillJson(route, 200, []);
      return;
    }

    if (url.includes('/notifications')) {
      await fulfillJson(route, 200, []);
      return;
    }

    if (method === 'POST' && /\/content-service\/files\/?$/.test(url)) {
      await fulfillJson(route, 201, {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'upload',
        extension: 'webp',
        kind: 'image',
        content_type: 'image/webp',
        size_bytes: 32,
        created_at: '2026-01-01T00:00:00Z',
      });
      return;
    }

    await fulfillJson(route, 200, {});
  });
}

export async function mockContentFileUploads(page: Page) {
  const uploaded: { url: string; filename: string }[] = [];

  await page.route('**/api/protected/content-service/files/', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await fulfillCorsPreflight(route);
      return;
    }

    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }

    const url = route.request().url();
    uploaded.push({ url, filename: url });

    await fulfillJson(route, 201, {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'upload',
      extension: 'webp',
      kind: 'image',
      content_type: 'image/webp',
      size_bytes: 32,
      created_at: '2026-01-01T00:00:00Z',
    });
  });

  return uploaded;
}

/** `demo=1` включает работу без сервера, для совместной доски он не нужен. */
export function boardPath({ offline = true } = {}) {
  const path = `/classrooms/${E2E_BOARD.classroomId}/boards/${E2E_BOARD.boardId}`;
  return offline ? `${path}?demo=1` : path;
}

export async function openBoard(page: Page, mocks: BoardMocks = {}) {
  await mockBoardSession(page, mocks);
  await mocks.prepare?.(page);
  await page.goto(boardPath({ offline: !mocks.collaboration }));
  await page.locator('[data-testid="board-canvas"]').waitFor({ state: 'visible', timeout: 30_000 });
}

export { E2E_BOARD };
