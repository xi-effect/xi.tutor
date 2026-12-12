// Test entry point launched by the Electron binary with an isolated persistent profile.
import { app, BrowserWindow, ipcMain, session } from 'electron';
import assert from 'node:assert/strict';
import { APP_ORIGIN, PARTITION } from '../src/shared/constants';
import { createAppOriginHandler } from '../src/main/protocol';

const [profile, web, preload, phase] = process.argv.slice(2);
app.setPath('userData', profile);
const deadline = setTimeout(() => app.exit(1), 45000);

async function run() {
  await app.whenReady();
  const ses = session.fromPartition(PARTITION);
  const cookie = {
    url: APP_ORIGIN,
    name: 'desktop-smoke',
    value: 'session-preserved',
    httpOnly: true,
    secure: true,
    expirationDate: Date.now() / 1000 + 300,
  };
  if (phase === 'a') await ses.cookies.set(cookie);
  assert.equal(
    (await ses.cookies.get({ url: APP_ORIGIN, name: cookie.name }))[0]?.value,
    cookie.value,
  );
  const route = createAppOriginHandler(ses, web);
  // Exercise cold startup without contacting production backends or analytics.
  ses.protocol.handle('https', (request) =>
    new URL(request.url).origin === APP_ORIGIN
      ? route(request)
      : new Response(null, { status: 503 }),
  );
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload,
      session: ses,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const ready = new Promise<void>((resolve) =>
    ipcMain.on('desktop-web:ready', (event) => {
      if (event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame)
        resolve();
    }),
  );
  await win.loadURL(APP_ORIGIN + '/signin');
  await ready;
  await ses.cookies.flushStore();
  clearTimeout(deadline);
  app.exit(0);
}
void run().catch((error) => {
  console.error(error);
  app.exit(1);
});
