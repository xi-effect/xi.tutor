import { expect, test } from '@playwright/test';
import type { RemoteInput } from 'common.platform';

test('control follows the stage and fullscreen player, releases on blur and leaves toolbar clicks local', async ({
  page,
}) => {
  const inputs: RemoteInput[] = [];
  await page.exposeFunction('recordRemoteInput', (input: RemoteInput) => inputs.push(input));
  // A local page on the Vite origin, with no login, room or native devices.
  await page.goto('/e2e/fixtures/remote-control-player.html');
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 200;
    const stream = canvas.captureStream();
    const attach = (video: HTMLVideoElement) => {
      video.srcObject = stream;
      video.muted = true;
      video.autoplay = true;
      canvas.getContext('2d')!.fillRect(0, 0, 400, 200);
    };
    attach(document.querySelector('video')!);
    document.querySelector('#expand')!.addEventListener('click', () => {
      const stage = document.createElement('section');
      stage.className = 'screen-share-stage';
      stage.innerHTML =
        '<video></video><button style="position:absolute;left:8px;top:80px">Close</button>';
      document.body.append(stage);
      document.querySelector('main')!.inert = true;
      attach(stage.querySelector('video')!);
      stage.querySelector('button')!.onclick = () => {
        stage.remove();
        document.querySelector('main')!.inert = false;
      };
    });
    const fixture = '/e2e/fixtures/remote-control-player.tsx';
    const { mount } = await import(/* @vite-ignore */ fixture);
    mount(
      document.querySelector('#mount'),
      stream.getVideoTracks()[0].id,
      Reflect.get(window, 'recordRemoteInput'),
    );
  });

  const text = () => inputs.filter((input) => input.type === 'text').map((input) => input.text);
  const buttons = () =>
    inputs.filter((input) => input.type === 'button').map((input) => input.down);
  await expect(page.locator('textarea')).toHaveCount(1);
  await page.locator('main video').click({ position: { x: 150, y: 120 } });
  await page.keyboard.press('a');
  await expect.poll(text).toEqual(['a']);
  await page.locator('#expand').click();
  const stage = page.locator('.screen-share-stage');
  await expect(stage.locator('textarea')).toHaveCount(1);
  await expect(stage.locator('video')).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('main video')).not.toHaveAttribute('data-sovlium-control', 'active');
  await stage.locator('video').click({ position: { x: 150, y: 120 } });
  await page.keyboard.press('b');
  await expect.poll(text).toEqual(['a', 'b']);
  await stage.evaluate((el) => el.requestFullscreen());
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await stage.locator('video').click({ position: { x: 150, y: 120 } });
  await page.mouse.down();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.mouse.up();
  await page.evaluate(() => document.exitFullscreen());
  await stage.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(stage).toHaveCount(0);
  await page.locator('main video').click({ position: { x: 150, y: 120 } });
  await page.keyboard.press('c');
  await expect.poll(text).toEqual(['a', 'b', 'c']);
  await expect
    .poll(buttons)
    .toEqual([true, false, true, false, true, false, true, false, true, false]);
});
