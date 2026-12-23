import { expect, test, type Page } from '@playwright/test';
import { mockAuthenticatedSession, mockNoise } from './fixtures/apiMocks';
import { mockUser } from './fixtures/mockUser';

const TEST_PAGE = '/e2e/fixtures/lesson-recording.html';

async function finishRecording(page: Page) {
  await page.getByRole('button', { name: 'Finish recording' }).click();
  await expect(page.getByText('Your lesson recording is ready')).toBeVisible();
}

async function downloadAndRead(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download recording' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('lesson.webm');
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const bytes: Buffer[] = [];
  for await (const chunk of stream!) bytes.push(chunk);
  expect(Buffer.concat(bytes).toString()).toBe('synthetic test recording');
}

for (const storage of ['OPFS', 'memory'] as const) {
  test(`не скачивает автоматически и отдаёт запись из тоста (${storage})`, async ({ page }) => {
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
    await expect(page.getByRole('button', { name: /Lesson recordings/ })).toHaveCount(0);
    if (storage === 'memory') {
      await expect(
        page
          .getByRole('region', { name: /Notifications/ })
          .getByText(/only stored until you close/),
      ).toBeVisible();
      const blocksLeaving = () =>
        page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
      expect(await blocksLeaving()).toBe(true);
    }

    await downloadAndRead(page);
    await downloadAndRead(page);
    expect(downloads).toBe(2);

    await page.getByRole('button', { name: 'Close toast' }).press('Enter');
    await expect(page.getByText('Your lesson recording is ready')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Download recording' })).toHaveCount(0);
  });
}

test('после перезагрузки не показывает список записей', async ({ page }) => {
  await page.goto(TEST_PAGE);
  await finishRecording(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Finish recording' })).toBeEnabled();
  await expect(page.getByRole('button', { name: /Lesson recordings/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Записи уроков (1)' })).toHaveCount(0);

  await page.route('https://api.sovlium.ru/**', (route) => route.abort());
  await mockNoise(page);
  await mockAuthenticatedSession(page, mockUser({ id: 1001, language: 'ru' }));
  await page.routeWebSocket('wss://api.sovlium.ru/**', (socket) => socket.close());
  await page.goto('/schedule');
  await expect(page.getByRole('button', { name: 'Записи уроков (1)' })).toHaveCount(0);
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

test('WebM скачивается из тоста и перематывается', async ({ page }) => {
  await page.goto(TEST_PAGE);
  await page.getByRole('button', { name: 'Finish playable video' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download recording' }).click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(chunk);
  const data = Buffer.concat(chunks);
  const media = await page.evaluate(
    async (bytes) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'video/webm' }));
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
        const audio = new OfflineAudioContext(1, 1, 48000);
        const decoded = await audio.decodeAudioData(new Uint8Array(bytes).buffer);
        const samples = decoded.getChannelData(0);
        const frequencyAt = (time: number) => {
          const start = Math.round(time * decoded.sampleRate);
          let crossings = 0;
          for (let i = start; i < start + decoded.sampleRate / 4; i++) {
            if (samples[i] < 0 && samples[i + 1] >= 0) crossings++;
          }
          return crossings * 4;
        };
        return {
          duration,
          position,
          ended: video.ended,
          first: frequencyAt(0.5),
          second: frequencyAt(1.7),
        };
      } finally {
        video.remove();
        URL.revokeObjectURL(url);
      }
    },
    [...data],
  );
  expect(media.duration).toBeGreaterThan(2);
  expect(media.duration).toBeLessThan(3);
  expect(media.position).toBeCloseTo(1.5, 1);
  expect(media.ended).toBe(true);
  expect(Math.abs(media.first - 440)).toBeLessThan(20);
  expect(Math.abs(media.second - 880)).toBeLessThan(20);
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
  await expect(page.getByRole('button', { name: /Lesson recordings/ })).toHaveCount(0);
  await downloadAndRead(page);
});
