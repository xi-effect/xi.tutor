import { expect, test, type Page } from '@playwright/test';
import { mockAuthenticatedSession, mockNoise } from './fixtures/apiMocks';
import { mockUser } from './fixtures/mockUser';

const ACTIVE = new Date('2026-12-19T12:00:00+03:00');
const END = new Date('2027-01-15T00:00:00+03:00');
const TITLE = 'Новогодние скидки';
const DISMISS = 'Скрыть новогодние скидки';
const PAY_AHEAD = 'Подписку можно купить заранее со скидкой.';

async function mockSubscription(page: Page, active: boolean) {
  await page.route('**/subscription-service/users/current/v2/subscription/', async (route) => {
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    await route.fulfill({
      headers,
      json: {
        plan: {
          kind: active ? 'pro' : null,
          max_active_classrooms: 3,
          max_total_storage_bytes: 104857600,
        },
        subscription: active ? { ends_at: '2027-02-01T12:00:00+03:00' } : null,
        auto_renewal: null,
        latest_automatic_payment: null,
      },
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(ACTIVE);
  await page.route('https://api.sovlium.ru/**', (route) => route.abort());
  await page.routeWebSocket('wss://api.sovlium.ru/**', (socket) => socket.close());
  await mockNoise(page);
});

test('плашка раскрывается в одну строку, а модалка открывает выбранный период без оплаты', async ({
  page,
}) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, true);
  let payments = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/manual-subscription-payments/')) {
      payments += 1;
    }
  });

  await page.goto('/schedule');
  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  const label = trigger.getByText(TITLE);
  const toggle = page.locator('#sidebar-toggle');
  await expect(label).toBeVisible();
  await expect(label).toHaveCSS('white-space', 'nowrap');
  await expect(label).toHaveCSS('transition-property', /opacity/);
  await expect(trigger.locator('[aria-hidden]')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await toggle.click();
  await expect(label).toBeHidden();
  await expect(trigger).toBeVisible();
  await toggle.click();
  await expect(label).toHaveCSS('white-space', 'nowrap');
  await expect(label).toHaveCSS('opacity', '1');
  await toggle.click();

  await trigger.click();
  const offer = page.getByRole('dialog', { name: TITLE });
  await expect(offer.getByText(PAY_AHEAD, { exact: false })).toBeVisible();
  await expect(offer.getByText(/^3\s990\s*₽$/)).toBeVisible();
  await expect(offer.getByText(/^2\s790\s*₽$/)).toBeVisible();

  await offer.getByRole('tab', { name: '360 дней', exact: true }).click();
  await expect(offer.getByText(/^13\s990\s*₽$/)).toBeVisible();
  await expect(offer.getByText(/^10\s990\s*₽$/)).toBeVisible();

  await offer.getByRole('tab', { name: '180 дней', exact: true }).click();
  await expect(offer.getByText(/^7\s590\s*₽$/)).toBeVisible();
  await expect(offer.getByText(/^5\s490\s*₽$/)).toBeVisible();
  await expect(offer.getByText(/Экономия 2\s100/)).toBeVisible();
  await offer.getByRole('button', { name: 'Перейти к оплате' }).click();
  await expect(page).toHaveURL(/\/settings\/subscription\?period=semiyearly/);
  await expect(page.getByText('Период подписки', { exact: true })).toBeVisible();
  await expect(page.getByText(/^5\s490\s*₽$/).first()).toBeVisible();
  expect(payments).toBe(0);
});

test('открывает обычную модалку из мобильного меню', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');
  const menu = page.locator('[data-umami-event="navigation-mobile-menu"]');
  await menu.click();
  await page.getByRole('button', { name: TITLE, exact: true }).click();
  const offer = page.getByRole('dialog', { name: TITLE });
  await expect(offer.getByText(/^2\s790\s*₽$/)).toBeVisible();
  await expect(offer.getByText(PAY_AHEAD, { exact: false })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(offer).toHaveCount(0);
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('button', { name: TITLE, exact: true }).click();
  await offer.getByRole('button', { name: 'Перейти к оплате' }).click();
  await expect(offer).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings\/subscription\?period=quarterly/);
  await expect(page.getByText('Период подписки', { exact: true })).toBeVisible();
});

test('скрывает открытую акцию после окончания без перезагрузки', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.clock.setFixedTime(new Date(END.getTime() - 1));
  await page.goto('/schedule');
  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: TITLE })).toBeVisible();

  await page.clock.setFixedTime(END);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(trigger).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: TITLE })).toHaveCount(0);
});

test('не показывает предложение ученику', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'student' }));
  await page.goto('/schedule');
  await expect(page.locator('[data-lesson-capture-root]')).toBeVisible();
  await expect(page.getByRole('button', { name: TITLE, exact: true })).toHaveCount(0);
});

test('открывает модалку по ссылке с параметром modal', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule?modal=new-year-promo&tab=week');

  const offer = page.getByRole('dialog', { name: TITLE });
  await expect(offer.getByText(/^2\s790\s*₽$/)).toBeVisible();
  await expect(page).toHaveURL(/\/schedule\?.*modal=new-year-promo/);
  await expect(page).toHaveURL(/tab=week/);

  await page.keyboard.press('Escape');
  await expect(offer).toHaveCount(0);
  await expect(page).not.toHaveURL(/modal=new-year-promo/);
  await expect(page).toHaveURL(/tab=week/);
});

test('открывает модалку по ссылке даже если плашку скрыли', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');
  await page.getByRole('button', { name: DISMISS }).click();
  await expect(page.getByRole('button', { name: TITLE, exact: true })).toHaveCount(0);

  await page.goto('/schedule?modal=new-year-promo');
  await expect(page.getByRole('dialog', { name: TITLE })).toBeVisible();
  await expect(page.getByRole('button', { name: TITLE, exact: true })).toHaveCount(0);
});

test('не открывает модалку по ссылке ученику и снимает параметр', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'student' }));
  await page.goto('/schedule?modal=new-year-promo');
  await expect(page.locator('[data-lesson-capture-root]')).toBeVisible();
  await expect(page.getByRole('dialog', { name: TITLE })).toHaveCount(0);
  await expect(page).not.toHaveURL(/modal=new-year-promo/);
});

test('не открывает модалку по ссылке после окончания акции', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.clock.setFixedTime(END);
  await page.goto('/schedule?modal=new-year-promo');
  await expect(page.locator('[data-lesson-capture-root]')).toBeVisible();
  await expect(page.getByRole('dialog', { name: TITLE })).toHaveCount(0);
  await expect(page).not.toHaveURL(/modal=new-year-promo/);
});

test('анимирует снежинки и суммы без зацикливания', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');

  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  await trigger.hover();
  await expect(trigger.locator('.new-year-promo-trigger-flake')).toHaveCSS(
    'animation-name',
    'new-year-promo-twinkle',
  );
  await trigger.click();
  const offer = page.getByRole('dialog', { name: TITLE });
  const flakes = offer.locator('.new-year-promo-flake');
  await expect(flakes).toHaveCount(3);
  await expect(flakes.first()).toHaveCSS('animation-name', 'new-year-promo-flurry');
  await expect(flakes.first()).toHaveCSS('animation-iteration-count', '1');
  await offer.getByRole('tab', { name: '180 дней' }).click();
  const price = offer.getByText(/^5\s490\s*₽$/);
  await expect(offer.getByText(/^7\s590\s*₽$/)).toHaveCSS('text-decoration-line', 'line-through');
  await expect(price).toHaveCSS('animation-name', 'new-year-promo-price-in');
  await expect(price).toHaveCSS('animation-iteration-count', '1');
});

test('выключает декоративное движение при уменьшении анимации', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');

  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  await trigger.hover();
  await expect(trigger.locator('.new-year-promo-trigger-flake')).toHaveCSS(
    'animation-name',
    'none',
  );
  await trigger.click();
  const offer = page.getByRole('dialog', { name: TITLE });
  await expect(offer.locator('.new-year-promo-flake').first()).toHaveCSS('animation-name', 'none');
  await offer.getByRole('tab', { name: '360 дней' }).click();
  await expect(offer.getByText(/^10\s990\s*₽$/)).toHaveCSS('animation-name', 'none');
});

test('скрывает плашку крестиком только в раскрытой навигации и запоминает выбор', async ({
  page,
}) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');

  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  const dismiss = page.getByRole('button', { name: DISMISS });
  const toggle = page.locator('#sidebar-toggle');
  await expect(dismiss).toBeVisible();
  await toggle.click();
  await expect(trigger).toBeVisible();
  await expect(dismiss).toBeHidden();
  await toggle.click();
  await dismiss.click();
  await expect(trigger).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: TITLE })).toHaveCount(0);

  await page.reload();
  await expect(toggle).toBeVisible();
  await expect(trigger).toHaveCount(0);
  await expect(dismiss).toHaveCount(0);
});

test('в мобильном меню крестик скрывает только плашку', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');
  const menu = page.locator('[data-umami-event="navigation-mobile-menu"]');
  await menu.click();
  const dismiss = page.getByRole('button', { name: DISMISS });
  const nav = page.getByRole('dialog').locator('[data-umami-event="navigation-mobile-schedule"]');
  await expect(nav).toBeVisible();
  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  await expect(trigger.locator('..')).toHaveCSS('background-color', 'rgb(92, 95, 209)');
  await expect(trigger).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(dismiss.locator('svg path')).toHaveCSS('fill', 'rgb(255, 255, 255)');
  await dismiss.click();
  await expect(nav).toBeVisible();
  await expect(page.getByRole('button', { name: TITLE, exact: true })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: TITLE })).toHaveCount(0);
});

test('сохраняет фирменный фон в покое и белый крестик при наведении', async ({ page }) => {
  await mockAuthenticatedSession(page, mockUser({ default_layout: 'tutor' }));
  await mockSubscription(page, false);
  await page.goto('/schedule');

  const trigger = page.getByRole('button', { name: TITLE, exact: true });
  const dismiss = page.getByRole('button', { name: DISMISS });
  const banner = trigger.locator('..');
  const icon = dismiss.locator('svg path');
  const transparent = 'rgba(0, 0, 0, 0)';
  const brand = 'rgb(92, 95, 209)';
  const brandHover = 'rgb(80, 83, 191)';
  const white = 'rgb(255, 255, 255)';

  await expect(banner).toHaveCSS('background-color', brand);
  await expect(trigger).toHaveCSS('background-color', transparent);
  await expect(dismiss).toHaveCSS('background-color', transparent);
  await expect(icon).toHaveCSS('fill', white);

  await trigger.hover();
  await expect(trigger).toHaveCSS('background-color', brandHover);
  await expect(dismiss).toHaveCSS('background-color', transparent);
  await expect(icon).toHaveCSS('fill', white);

  await dismiss.hover();
  await expect(trigger).toHaveCSS('background-color', transparent);
  await expect(dismiss).toHaveCSS('background-color', brandHover);
  await expect(icon).toHaveCSS('fill', white);

  await page.locator('#sidebar-toggle').click();
  await expect(banner).toHaveCSS('background-color', brand);
  await expect(trigger).toHaveCSS('background-color', transparent);
  await expect(dismiss).toBeHidden();
});
