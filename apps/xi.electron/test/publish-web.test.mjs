import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readManifest } from '../src/web-update/manifest.mjs';

const script = fileURLToPath(new URL('../scripts/desktop-web-release.mjs', import.meta.url));

test('production signing key is deterministic across runner line endings', async (t) => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'sovlium-pin-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const pin = async (name, value) => {
    const file = path.join(temp, name);
    execFileSync(process.execPath, [script, 'public-key', file], {
      env: { ...process.env, SSH_PRIVATE_KEY: value, DESKTOP_WEB_SIGNING_KEY: '' },
    });
    return fs.readFile(file, 'utf8');
  };
  const expected = await pin('first', 'test-only\ncredential');
  assert.match(expected, /BEGIN PUBLIC KEY/);
  assert.equal(await pin('second', 'test-only\r\ncredential\r\n'), expected);
  assert.notEqual(await pin('rotated', 'new-test-only-credential'), expected);
});

test(
  'both deployment roots retain signed archives through a browser rsync --delete',
  {
    skip: spawnSync('rsync', ['--version']).status !== 0,
  },
  async (t) => {
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'sovlium-publish-'));
    t.after(() => fs.rm(temp, { recursive: true, force: true }));
    const env = { ...process.env, SSH_PRIVATE_KEY: 'fixture-only', DESKTOP_WEB_SIGNING_KEY: '' };
    const run = (...args) => execFileSync(process.execPath, [script, ...args], { cwd: temp, env });
    const rsync = (...args) => execFileSync('rsync', args, { cwd: temp });
    const put = async (name, value) => {
      const target = path.join(temp, name);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, value);
    };
    await put('web/index.html', 'A');
    await put('web/assets/extensionless', 'worker-data');
    await put('site/index.html', 'browser');
    await put('site/assets/current.js', 'browser js');
    await put('primary/assets/obsolete.js', 'old');
    await put('secondary/assets/obsolete.js', 'old');
    run('public-key', 'pin');
    run('sign', 'local.json', 'web', 'a', 'delivery/assets/desktop-web');
    // Simulated Nginx file lookup: primary first, then secondary, SPA for extensionless URLs.
    const mock = path.join(temp, 'origin.mjs');
    await fs.writeFile(
      mock,
      `import fs from 'node:fs/promises';
globalThis.fetch = async (url, opts) => {
  if (opts.redirect !== 'error' || opts.credentials !== 'omit') throw Error('Invalid transport');
  const u = new URL(url);
  if (u.origin !== 'https://app.sovlium.ru' || !/\\.[^/.]+$/.test(u.pathname)) return new Response('SPA');
  for (const root of ['primary','secondary']) {
    try {return new Response(await fs.readFile(root + u.pathname));} catch(e) {if(e.code !== 'ENOENT') throw e;}
  }
  return new Response('Not found',{status:404});
};`,
    );
    for (const root of ['secondary', 'primary'])
      rsync('--recursive', '--checksum', 'delivery/', root + '/');
    await fs.mkdir(path.join(temp, 'pointer/desktop-web'), { recursive: true });
    const verify = (file) =>
      execFileSync(process.execPath, ['--import', mock, script, 'verify-live', file, 'pin', 'a'], {
        cwd: temp,
        env,
      });
    verify('pointer/desktop-web/latest.html');
    for (const root of ['secondary', 'primary']) {
      rsync('--recursive', '--checksum', 'pointer/', root + '/');
      rsync(
        '--recursive',
        '--delete',
        '--exclude=/assets/desktop-web/',
        '--exclude=/desktop-web/',
        'site/assets',
        'site/index.html',
        root + '/',
      );
      assert.equal(
        await fs.readFile(
          path.join(temp, root, 'assets/desktop-web/a/files/assets/extensionless.bin'),
          'utf8',
        ),
        'worker-data',
      );
      const raw = await fs.readFile(path.join(temp, root, 'desktop-web/latest.html'), 'utf8');
      assert.equal(
        readManifest(raw, await fs.readFile(path.join(temp, 'pin'), 'utf8')).buildId,
        'a',
      );
      await assert.rejects(fs.stat(path.join(temp, root, 'assets/obsolete.js')), {
        code: 'ENOENT',
      });
    }
    // Also exercise public verification when Nginx must serve an asset from secondary.
    await fs.unlink(path.join(temp, 'primary/assets/desktop-web/a/files/index.html.bin'));
    verify('restored.html');
  },
);
