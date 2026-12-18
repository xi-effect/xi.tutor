import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockAuthenticatedSession, mockNoise } from './fixtures/apiMocks';
import { mockUser } from './fixtures/mockUser';

const TEST_PAGE = '/e2e/fixtures/lesson-recording.html';

const downloadsMenu = (page: Page) => page.getByRole('button', { name: /Lesson recordings/ });

async function finishRecording(page: Page) {
  await page.getByRole('button', { name: 'Finish recording' }).click();
  await expect(page.getByText('Your lesson recording is ready')).toBeVisible();
}

async function downloadAndRead(page: Page) {
  await downloadsMenu(page).click();
  const action = page.getByRole('dialog', { name: /Lesson recordings/ }).getByRole('button', {
    name: 'Download recording',
  });
  const pending = page.waitForEvent('download');
  await action.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('lesson.webm');
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const bytes: Buffer[] = [];
  for await (const chunk of stream!) bytes.push(chunk);
  expect(Buffer.concat(bytes).toString()).toBe('synthetic test recording');
  await page.keyboard.press('Escape');
  await expect(downloadsMenu(page)).toBeFocused();
}

for (const storage of ['OPFS', 'memory'] as const) {
  test(`не скачивает автоматически и сохраняет запись вне тоста (${storage})`, async ({ page }) => {
    await page.clock.install();
    if (storage === 'memory') {
      await page.addInitScript(() => {
        Object.defineProperty(navigator.storage, 'getDirectory', {
          value: async () => {
            throw new DOMException('OPFS unavailable', 'NotSupportedError');
          },
        });
      });
    }
    let downloads = 0;
    page.on('download', () => downloads++);
    await page.goto(TEST_PAGE);
    await finishRecording(page);
    expect(downloads).toBe(0);
    await expect(page.getByText(/Once it downloads/)).toBeVisible();
    if (storage === 'memory') {
      await expect(
        page
          .getByRole('region', { name: /Notifications/ })
          .getByText(/only stored until you close/),
      ).toBeVisible();
    }

    await page.getByRole('button', { name: 'Close toast' }).press('Enter');
    await expect(page.getByText('Your lesson recording is ready')).toBeHidden();
    await page.clock.fastForward(61_000);
    const blocksLeaving = () =>
      page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
    expect(await blocksLeaving()).toBe(storage === 'memory');
    await downloadAndRead(page);
    await downloadAndRead(page);
    expect(downloads).toBe(2);

    await page.clock.fastForward(60 * 60_000);
    await expect(downloadsMenu(page)).toHaveCount(0);
    expect(await blocksLeaving()).toBe(false);
  });
}

test('восстанавливает готовый файл после перезагрузки только для его аккаунта', async ({
  page,
}) => {
  await page.goto(TEST_PAGE);
  await finishRecording(page);
  await page.reload();
  await expect(downloadsMenu(page)).toBeVisible();
  await downloadAndRead(page);

  await page.goto(`${TEST_PAGE}?owner=2002`);
  await expect(page.getByRole('button', { name: 'Finish recording' })).toBeEnabled();
  await expect(downloadsMenu(page)).toHaveCount(0);

  await page.route('https://api.sovlium.ru/**', (route) => route.abort());
  await mockNoise(page);
  await mockAuthenticatedSession(page, mockUser({ id: 1001, language: 'ru' }));
  await page.routeWebSocket('wss://api.sovlium.ru/**', (socket) => socket.close());
  await page.goto('/schedule');
  await expect(page.getByRole('button', { name: 'Записи уроков (1)' })).toBeVisible();
});

test('выдаёт большой WebM без чтения целого файла для исправления длительности', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const read = FileReader.prototype.readAsArrayBuffer;
    FileReader.prototype.readAsArrayBuffer = function (blob) {
      if (blob.size > 64 * 1024 * 1024) {
        document.documentElement.setAttribute('data-read-large-recording', 'true');
        throw new Error('Unexpected full read of a large recording');
      }
      return read.call(this, blob);
    };
  });

  await page.goto(`${TEST_PAGE}?large=1`);
  await finishRecording(page);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download recording' }).click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  let size = 0;
  for await (const chunk of stream!) size += chunk.length;
  expect(size).toBe(65 * 1024 * 1024);
  await expect(page.locator('html')).not.toHaveAttribute('data-read-large-recording', 'true');
});

test('панель доступна над полноэкранным слоем звонка после закрытия тоста', async ({ page }) => {
  await page.goto(`${TEST_PAGE}?call=1`);
  await page.addStyleTag({ url: new URL('/src/index.css?direct', page.url()).href });
  await finishRecording(page);
  await expect(downloadsMenu(page)).toHaveCSS('position', 'fixed');
  await page.getByRole('button', { name: 'Close toast' }).press('Enter');
  await expect(page.getByText('Your lesson recording is ready')).toBeHidden();
  await downloadAndRead(page);

  await page.getByRole('button', { name: 'Fullscreen call' }).click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement?.id))
    .toBe('recording-test-host');
  const menuInFullscreen = page.locator('#recording-test-host').getByRole('button', {
    name: /Lesson recordings/,
  });
  await expect(menuInFullscreen).toBeVisible();
  await downloadAndRead(page);
});

async function readPlayableDownload(page: Page, action: Locator) {
  const pending = page.waitForEvent('download');
  await action.click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(chunk);
  return Buffer.concat(chunks);
}

test('WebM восстанавливается без повторного разбора кадров и перематывается', async ({ page }) => {
  await page.goto(TEST_PAGE);
  await page.getByRole('button', { name: 'Finish playable video' }).click();
  const original = await readPlayableDownload(
    page,
    page.getByRole('button', { name: 'Download recording' }),
  );

  await page.addInitScript(() => {
    const mediaParts = new WeakSet<Blob>();
    const slice = Blob.prototype.slice;
    const arrayBuffer = Blob.prototype.arrayBuffer;
    Blob.prototype.slice = function (...args) {
      const part = slice.apply(this, args);
      if ((this instanceof File && this.name === 'raw') || mediaParts.has(this)) {
        mediaParts.add(part);
      }
      return part;
    };
    Blob.prototype.arrayBuffer = function () {
      if ((this instanceof File && this.name === 'raw') || mediaParts.has(this)) {
        document.documentElement.setAttribute('data-rescanned-raw-recording', 'true');
      }
      return arrayBuffer.call(this);
    };
  });

  await page.reload();
  await downloadsMenu(page).click();
  const restored = await readPlayableDownload(
    page,
    page
      .getByRole('dialog', { name: /Lesson recordings/ })
      .getByRole('button', { name: 'Download recording' }),
  );
  expect(restored.equals(original)).toBe(true);
  await expect(page.locator('html')).not.toHaveAttribute('data-rescanned-raw-recording', 'true');
  const media = await page.evaluate(
    async (data) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'video/webm' }));
      video.muted = true;
      document.body.append(video);
      try {
        const waitFor = (event: string) =>
          new Promise<void>((resolve, reject) => {
            video.addEventListener(event, () => resolve(), { once: true });
            video.addEventListener('error', () => reject(new Error('Cannot decode WebM')), {
              once: true,
            });
          });
        const metadata = waitFor('loadedmetadata');
        video.src = url;
        await metadata;
        const duration = video.duration;
        const seeked = waitFor('seeked');
        video.currentTime = 1.5;
        await seeked;
        const position = video.currentTime;
        const ended = waitFor('ended');
        await video.play();
        await ended;
        return { duration, position, ended: video.ended };
      } finally {
        video.remove();
        URL.revokeObjectURL(url);
      }
    },
    [...restored],
  );
  expect(media.duration).toBeGreaterThan(2);
  expect(media.duration).toBeLessThan(3);
  expect(media.position).toBeCloseTo(1.5, 1);
  expect(media.ended).toBe(true);
});

test('при исчерпании квоты предупреждает и отдаёт доступный фрагмент', async ({ page }) => {
  await page.addInitScript(() => {
    const write = FileSystemWritableFileStream.prototype.write;
    FileSystemWritableFileStream.prototype.write = function (data) {
      if (data instanceof Blob) {
        return Promise.reject(
          new DOMException('Injected storage quota error', 'QuotaExceededError'),
        );
      }
      return write.call(this, data);
    };
  });

  await page.goto(`${TEST_PAGE}?quota=1`);
  await page.getByRole('button', { name: 'Finish recording' }).click();
  await expect(page.getByText('The recording may be incomplete')).toBeVisible();
  await expect(page.getByText(/Recording storage is full/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Your lesson recording is ready')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close toast' }).press('Enter');
  await downloadAndRead(page);
});
