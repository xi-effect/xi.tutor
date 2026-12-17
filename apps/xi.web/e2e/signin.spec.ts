import { expect, test } from '@playwright/test';
import {
  mockAuthenticatedSession,
  mockAuthenticatedSessionWithNetworkBlip,
  mockHomeAfterAuth,
  mockNoise,
  mockSigninFailure,
  mockSigninSuccess,
  mockUnauthenticatedSession,
} from './fixtures/apiMocks';
import { mockUser } from './fixtures/mockUser';
import { fillSigninForm, submitSignin } from './fixtures/forms';

test.describe('Signin', () => {
  test.beforeEach(async ({ page }) => {
    // Mocks registered by each test take precedence; no request should reach production.
    await page.route('https://api.sovlium.ru/**', (route) => route.abort());
    await page.route('https://umami.sovlium.ru/**', (route) => route.abort());
    await mockNoise(page);
  });

  test('гость на /signin проверяет сессию одним home', async ({ page }) => {
    await mockUnauthenticatedSession(page);

    let finished = 0;
    let failed = 0;
    page.on('requestfinished', (request) => {
      if (request.method() === 'GET' && request.url().includes('/users/current/home/')) {
        finished += 1;
      }
    });
    page.on('requestfailed', (request) => {
      if (request.method() === 'GET' && request.url().includes('/users/current/home/')) {
        failed += 1;
      }
    });

    await page.goto('/signin');
    await expect(page.getByRole('heading', { name: 'Вход в аккаунт' })).toBeVisible();
    // Дождаться возможного ретрая (пауза 400 мс), если он всё же уйдёт.
    await page.waitForTimeout(1000);

    expect(finished).toBe(1);
    expect(failed).toBeLessThanOrEqual(1);
  });

  test('редиректит неавторизованный deep link на /signin', async ({ page }) => {
    await mockUnauthenticatedSession(page);
    await page.goto('/classrooms/1');
    await expect(page).toHaveURL(/\/signin/);
    expect(page.url()).toContain('redirect');
  });

  test('не показывает форму входа, если сессия уже есть', async ({ page }) => {
    const user = mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' });
    await mockAuthenticatedSession(page, user);

    await page.goto('/signin');

    await expect(page).not.toHaveURL(/\/signin/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Вход в аккаунт' })).toHaveCount(0);
  });

  test('с живой сессией уводит с /signin на redirect', async ({ page }) => {
    const user = mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' });
    await mockAuthenticatedSession(page, user);

    await page.goto('/signin?redirect=/classrooms');

    await expect(page).toHaveURL(/\/classrooms/, { timeout: 15_000 });
  });

  test('показывает ошибку при неизвестном email', async ({ page }) => {
    await mockUnauthenticatedSession(page);
    await mockSigninFailure(page, 'User not found');

    await page.goto('/signin');
    await expect(page.getByRole('heading', { name: 'Вход в аккаунт' })).toBeVisible();

    await fillSigninForm(page, 'missing@example.com', 'password1');
    await submitSignin(page);

    await expect(
      page.locator('[id$="-form-item-message"]').filter({ hasText: 'Не удалось найти аккаунт' }),
    ).toBeVisible();
  });

  test('показывает ошибку при неверном пароле', async ({ page }) => {
    await mockUnauthenticatedSession(page);
    await mockSigninFailure(page, 'Wrong password');

    await page.goto('/signin');
    await fillSigninForm(page, 'user@example.com', 'wrong-pass');
    await submitSignin(page);

    await expect(
      page.locator('[id$="-form-item-message"]').filter({ hasText: 'Неправильный пароль' }),
    ).toBeVisible();
  });

  test('успешный вход с redirect query', async ({ page }) => {
    const user = mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' });
    const home = await mockHomeAfterAuth(page, user);
    await mockSigninSuccess(page);

    let finishedHomes = 0;
    page.on('requestfinished', (request) => {
      if (request.method() === 'GET' && request.url().includes('/users/current/home/')) {
        finishedHomes += 1;
      }
    });

    await page.goto('/signin?redirect=/schedule');
    await fillSigninForm(page, user.email, 'password1');

    home.markAuthenticated();
    await submitSignin(page);

    await expect(page).toHaveURL(/\/schedule/, { timeout: 15_000 });
    // Один home до входа и один после, уже с кукой. Ретрая на 401 нет.
    await expect.poll(() => finishedHomes).toBe(2);
  });

  test('повторяет загрузку профиля после двух 503 без повторного signin', async ({ page }) => {
    const user = mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' });
    const home = await mockHomeAfterAuth(page, user);
    await mockSigninSuccess(page);

    let signinPosts = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/user-service/signin/')) {
        signinPosts += 1;
      }
    });

    await page.goto('/signin?redirect=/schedule');
    await fillSigninForm(page, user.email, 'password1');
    home.markAuthenticated(2);
    await submitSignin(page);

    const profileError = page.getByRole('heading', { name: 'Не удалось загрузить профиль' });
    await expect(profileError).toBeVisible();
    const profileLoaded = page.waitForResponse(
      (response) => response.url().endsWith('/users/current/home/') && response.status() === 200,
    );
    await page.getByRole('button', { name: 'Повторить', exact: true }).click();
    await profileLoaded;
    await expect(profileError).toHaveCount(0);
    await expect(page).toHaveURL(/\/schedule/);
    await expect(page.locator('[data-lesson-capture-root]')).toBeVisible();
    expect(signinPosts).toBe(1);
  });

  test('показывает таймаут signin и не отправляет пароль повторно', async ({ page }) => {
    await mockUnauthenticatedSession(page);
    await mockSigninSuccess(page);
    let signinPosts = 0;

    await page.route('**/api/public/user-service/signin/', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.fallback();
        return;
      }
      signinPosts += 1;
      // Оставляем запрос без ответа: должен сработать клиентский таймаут.
    });

    await page.goto('/signin');
    await fillSigninForm(page, 'user@example.com', 'password1');
    await submitSignin(page);
    await expect(page.getByText('Не дождались ответа. Попробуйте войти ещё раз.')).toBeVisible({
      timeout: 16_000,
    });
    await expect(page.getByRole('button', { name: 'Войти' })).toBeEnabled();
    expect(signinPosts).toBe(1);
  });

  test('Socket.IO не блокирует расписание и отменяет переподключение при выходе', async ({
    page,
  }) => {
    const user = mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' });
    await mockAuthenticatedSession(page, user);
    let attempts = 0;
    let closedByClient = false;

    await page.routeWebSocket(/api\.sovlium\.ru\/socket\.io\//, (socket) => {
      attempts += 1;
      if (attempts === 1) {
        socket.close({ code: 1011, reason: 'Temporary interruption' });
        return;
      }

      // Второй транспорт открыт, но Socket.IO ещё ждёт серверный handshake.
      socket.onClose(() => {
        closedByClient = true;
      });
    });

    await page.goto('/schedule');
    await expect(page.locator('[data-lesson-capture-root]')).toBeVisible();
    await expect.poll(() => attempts).toBe(2);

    await mockUnauthenticatedSession(page);
    await page.locator('#hints-button').click();
    await page.getByRole('menuitem', { name: 'Выйти', exact: true }).click();
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Вход в аккаунт' })).toBeVisible();
    await expect.poll(() => closedByClient, { timeout: 5000 }).toBe(true);
    expect(attempts).toBe(2);
  });

  test('краткий обрыв сети при refresh не открывает /signin', async ({ page }) => {
    const user = mockUser({ onboarding_stage: 'completed', default_layout: 'tutor' });
    await mockAuthenticatedSessionWithNetworkBlip(page, user, 1);

    await page.goto('/schedule');

    await expect(page).toHaveURL(/\/schedule/, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/\/signin/);
  });
});
