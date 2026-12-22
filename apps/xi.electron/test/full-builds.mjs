// Integration runner for two real Vite --mode electron output directories.
// Only the transport is substituted. Signing CLI, cache and origin handler are production code.
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import electron from 'electron';
import { WebCache } from '../src/web-update/cache.mjs';
import { BUILDS, LATEST } from '../src/web-update/manifest.mjs';

const [a, b] = process.argv.slice(2).map((p) => path.resolve(p));
if (!a || !b) throw Error('Pass two distinct build-electron directories');
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sovlium-full-builds-'));
const project = fileURLToPath(new URL('../', import.meta.url));
const keys = generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
try {
  const sources = { a, b };
  for (const [id, source] of Object.entries(sources)) {
    execFileSync(
      process.execPath,
      [
        path.join(project, 'scripts/desktop-web-release.mjs'),
        'sign',
        path.join(tmp, id + '.json'),
        source,
        id,
        path.join(tmp, 'tree'),
      ],
      {
        env: {
          ...process.env,
          SOVLIUM_WEB_PUBLIC_KEY: keys.publicKey,
          DESKTOP_WEB_SIGNING_KEY: keys.privateKey,
        },
      },
    );
  }
  let published = 'a';
  const get = (url) => {
    if (url === LATEST) return fs.readFile(path.join(tmp, published + '.json'));
    return fs.readFile(path.join(tmp, 'tree', url.slice(BUILDS.length)));
  };
  const boot = () => new WebCache(path.join(tmp, 'profile', 'web-cache'), a, keys.publicKey, get);
  const compiled = path.join(tmp, 'protocol.mjs');
  await build({
    entryPoints: [path.join(project, 'src/main/protocol.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: compiled,
  });
  const { createAppOriginHandler } = await import(pathToFileURL(compiled));
  async function launch() {
    const cache = boot();
    const handler = createAppOriginHandler(
      {
        fetch: () => {
          throw Error('Unexpected network request');
        },
      },
      await cache.open(),
      cache.inventory,
    );
    const request = (p) => handler(new Request('https://app.sovlium.ru' + p));
    const html = await (await request('/signin')).text();
    const entry = html.match(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/)[1];
    const js = await (await request(entry)).text();
    const lazy = [...js.matchAll(/import\(["\x27\x60]\.\/([\w.-]+\.js)["\x27\x60]\)/g)][0]?.[1];
    assert.ok(lazy, 'Expected a Vite dynamic import');
    const chunk = '/assets/' + lazy;
    return { cache, entry, request, chunk };
  }
  async function render(phase, cache) {
    if (!process.argv.includes('--electron')) return;
    const main = path.join(tmp, 'render.cjs');
    await build({
      entryPoints: [path.join(project, 'test/render-build.cts')],
      bundle: true,
      platform: 'node',
      external: ['electron'],
      format: 'cjs',
      outfile: main,
    });
    execFileSync(
      electron,
      [
        main,
        path.join(tmp, 'profile'),
        path.join(cache.directory(phase), 'web'),
        path.join(project, 'out/preload/index.cjs'),
        phase,
      ],
      { timeout: 55000, stdio: 'inherit' },
    );
  }
  const embedded = await launch();
  await embedded.cache.check();
  const first = await launch();
  assert.equal(first.cache.active, 'a');
  await render('a', first.cache);
  await first.cache.confirm();
  published = 'b';
  await first.cache.check();
  const late = await first.request(first.chunk);
  assert.equal(late.status, 200);
  assert.deepEqual(
    Buffer.from(await late.arrayBuffer()),
    await fs.readFile(path.join(a, first.chunk)),
  );
  const loadLocale = async (version) => {
    const file = path.join(version.cache.directory(version.cache.active), 'web', version.chunk);
    assert.ok(Object.keys(await import(pathToFileURL(file))).length);
  };
  await loadLocale(first);
  const second = await launch();
  assert.equal(second.cache.active, 'b');
  assert.notEqual(first.entry, second.entry);
  assert.equal((await second.request(first.entry)).status, 404);
  assert.equal((await first.request(second.entry)).status, 404);
  assert.equal((await second.request(second.chunk)).status, 200);
  await loadLocale(second);
  await render('b', second.cache);
  await second.cache.confirm();
  published = 'a';
  await second.cache.check();
  const restored = await launch();
  assert.equal(restored.entry, first.entry);
  await restored.cache.confirm();
  console.log('Full builds A -> B -> A passed', first.entry, second.entry);
} finally {
  await fs.rm(tmp, { recursive: true, force: true });
}
