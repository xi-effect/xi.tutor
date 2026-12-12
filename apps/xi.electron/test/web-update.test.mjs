import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { WebCache } from '../src/web-update/cache.mjs';
import { download, LATEST, readManifest } from '../src/web-update/manifest.mjs';

const keys = generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
function envelope(m) {
  const payload = JSON.stringify(m);
  return Buffer.from(
    JSON.stringify({
      payload,
      signature: sign(null, Buffer.from(payload), keys.privateKey).toString('base64'),
    }),
  );
}
function release(buildId) {
  const files = new Map([
    ['index.html', Buffer.from('<script type="module" src="/entry.js"></script>')],
    ['entry.js', Buffer.from("export const load = () => import('./chunk.mjs')")],
    ['chunk.mjs', Buffer.from('export default ' + JSON.stringify(buildId))],
  ]);
  const m = {
    buildId,
    schemaVersion: 1,
    nativeApi: { min: 1, max: 1 },
    files: [...files].map(([path, bytes]) => ({
      path,
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    })),
  };
  return { m, files };
}

test('signed inventory and cross-platform path validation', () => {
  const { m } = release('example');
  const read = () => readManifest(envelope(m).toString(), keys.publicKey);
  assert.deepEqual(read(), m);
  assert.throws(
    () => readManifest(envelope(m).toString().replace('example', 'altered'), keys.publicKey),
    /signature/,
  );
  for (const bad of ['../oops', 'C:/oops', 'assets/CON.txt', 'a\\b', 'x/%2e%2e', 'index.html']) {
    m.files[1].path = bad;
    assert.throws(read);
  }
  m.files[1].path = 'entry.js';
  m.nativeApi.min = 2;
  assert.throws(read, /Incompatible/);
  m.schemaVersion = 2;
  assert.throws(read, /schema/);
});

test('bounded anonymous transport rejects redirects, oversized responses and foreign origins', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.credentials, 'omit');
    return new Response('123');
  });
  assert.equal((await download(LATEST, 3)).toString(), '123');
  await assert.rejects(download(LATEST, 2), /size limit/);
  await assert.rejects(download('https://untrusted.invalid', 1), /URL/);
});

test('background staging, complete startup verification, rollback and offline recovery', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sovlium-update-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  let feed = release('a');
  let requests = 0;
  let offline = false;
  const get = async (url) => {
    requests++;
    if (offline) throw Error('offline');
    if (url === LATEST) return envelope(feed.m);
    const bytes = feed.files.get(
      url
        .split('/')
        .pop()
        .replace(/\.bin$/, ''),
    );
    if (!bytes) throw Error('missing chunk');
    return bytes;
  };
  const boot = async () => {
    const cache = new WebCache(root, 'bundled', keys.publicKey, get);
    return { cache, web: await cache.open() };
  };
  let { cache } = await boot();
  await Promise.all([cache.check(), cache.check()]);
  assert.equal(requests, 4);
  assert.equal(cache.active, null);
  let launch = await boot();
  cache = launch.cache;
  const activeWeb = launch.web;
  await cache.confirm();
  feed = release('b');
  feed.files.delete('chunk.mjs');
  await assert.rejects(cache.check(), /missing/);
  assert.equal(cache.state.pending, null);
  assert.deepEqual(await fs.readdir(path.join(root, 'staging')), []);
  feed = release('b');
  feed.files.set('chunk.mjs', Buffer.alloc(feed.m.files[2].size));
  await assert.rejects(cache.check(), /SHA-256/);
  feed = release('b');
  await cache.check();
  assert.equal(cache.active, 'a');
  assert.equal((await import(path.join(activeWeb, 'chunk.mjs'))).default, 'a');
  launch = await boot();
  assert.equal((await import(path.join(launch.web, 'chunk.mjs'))).default, 'b');
  cache = launch.cache;
  await cache.confirm();
  assert.equal(cache.state.previous, 'a');
  feed = release('c');
  feed.m.nativeApi = { min: 2, max: 2 };
  const before = requests;
  await assert.rejects(cache.check(), /Incompatible/);
  assert.equal(requests, before + 1);
  feed = release('a');
  await cache.check();
  cache = (await boot()).cache;
  await cache.confirm();
  assert.equal(cache.active, 'a');
  feed = release('bad-boot');
  await cache.check();
  assert.equal((await boot()).cache.state.trial, 'bad-boot');
  cache = (await boot()).cache;
  assert.equal(cache.active, 'a');
  await cache.check();
  assert.equal(cache.state.pending, null);
  assert.deepEqual((await fs.readdir(path.join(root, 'builds'))).sort(), ['a', 'b']);
  offline = true;
  await assert.rejects(cache.check(), /offline/);
  await fs.unlink(path.join(root, 'builds', 'a', 'web', 'chunk.mjs'));
  assert.equal((await boot()).cache.active, 'b');
  await fs.writeFile(path.join(root, 'state.json'), '{');
  assert.equal((await boot()).web, 'bundled');
});
