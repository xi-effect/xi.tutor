import fs from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  download,
  eachFile,
  fileUrl,
  LATEST,
  MANIFEST_LIMIT,
  readManifest,
  validId,
} from './manifest.mjs';

export function verifyFile(bytes, file) {
  if (
    bytes.length !== file.size ||
    createHash('sha256').update(bytes).digest('hex') !== file.sha256
  )
    throw Error('Invalid size or SHA-256: ' + file.path);
}

const empty = () => ({ current: null, previous: null, pending: null, trial: null, rejected: [] });

export class WebCache {
  constructor(root, bundled, key, get = download) {
    Object.assign(this, { root, bundled, key, get, state: empty(), active: null });
  }

  async save(next) {
    const file = path.join(this.root, 'state.json');
    const temp = path.join(this.root, 'state-' + randomUUID() + '.tmp');
    try {
      await fs.writeFile(temp, JSON.stringify(next), { flag: 'wx' });
      await fs.rename(temp, file);
    } finally {
      await fs.rm(temp, { force: true });
    }
    this.state = next;
  }

  directory(id) {
    if (!validId(id)) throw Error('Invalid build ID');
    return path.join(this.root, 'builds', id);
  }

  async verify(id, pin = false) {
    const dir = this.directory(id);
    const m = readManifest(await fs.readFile(path.join(dir, 'manifest.json'), 'utf8'), this.key);
    if (m.buildId !== id) throw Error('Manifest ID mismatch');
    const web = path.join(dir, 'web');
    const expected = new Set(m.files.map((f) => f.path));
    async function walk(base) {
      for (const entry of await fs.readdir(path.join(web, base), { withFileTypes: true })) {
        const name = path.posix.join(base, entry.name);
        if (entry.isDirectory()) await walk(name);
        else if (!entry.isFile() || !expected.delete(name)) throw Error('Unexpected cache entry');
      }
    }
    for (const base of [path.dirname(dir), dir, web]) {
      if (!(await fs.lstat(base)).isDirectory()) throw Error('Invalid cache directory');
    }
    await walk('');
    if (expected.size) throw Error('Incomplete cache');
    await eachFile(m.files, async (f) => verifyFile(await fs.readFile(path.join(web, f.path)), f));
    if (pin) this.inventory = new Map(m.files.map((f) => [f.path, f]));
    return web;
  }

  async open() {
    for (const dir of [this.root, path.join(this.root, 'builds')]) {
      await fs.mkdir(dir, { recursive: true });
      if (!(await fs.lstat(dir)).isDirectory()) throw Error('Invalid web-cache directory');
    }
    try {
      const s = JSON.parse(await fs.readFile(path.join(this.root, 'state.json'), 'utf8'));
      if (
        !['current', 'previous', 'pending', 'trial'].every((k) => s[k] === null || validId(s[k])) ||
        !Array.isArray(s.rejected) ||
        !s.rejected.every(validId)
      )
        throw Error('Invalid state');
      this.state = s;
    } catch (e) {
      if (e.code !== 'ENOENT') console.warn('[desktop-web] state', e.message);
    }
    await fs.rm(path.join(this.root, 'staging'), { recursive: true, force: true });
    const s = { ...this.state };
    if (s.trial) {
      console.warn('[desktop-web] rollback after incomplete startup', s.trial);
      s.rejected = [...new Set([...s.rejected, s.trial])];
      s.trial = null;
    }
    for (const id of new Set([s.pending, s.current, s.previous])) {
      if (!id || s.rejected.includes(id)) continue;
      try {
        await this.verify(id, true);
      } catch (e) {
        console.warn('[desktop-web] rollback', id, e.message);
        s.rejected.push(id);
        continue;
      }
      this.active = id;
      break;
    }
    if (this.active && this.active === s.pending && this.active !== s.current)
      s.trial = this.active;
    else if (this.active !== s.current) {
      s.current = this.active;
      s.previous = null;
    }
    s.pending = null;
    await this.save(s);
    for (const id of await fs.readdir(path.join(this.root, 'builds'))) {
      if (validId(id) && ![s.current, s.previous, s.trial].includes(id))
        await fs.rm(this.directory(id), { recursive: true, force: true });
    }
    console.info('[desktop-web] active', this.active ?? 'bundled');
    return this.active ? path.join(this.directory(this.active), 'web') : this.bundled;
  }

  async confirm() {
    if (!this.state.trial) return;
    await this.save({
      ...this.state,
      previous: this.state.current,
      current: this.active,
      trial: null,
    });
    console.info('[desktop-web] confirmed', this.active);
  }

  check() {
    if (!this.inflight)
      this.inflight = this.prepare().finally(() => {
        this.inflight = null;
      });
    return this.inflight;
  }

  async prepare() {
    if (this.state.trial || !this.key) return;
    console.info('[desktop-web] checking');
    const raw = await this.get(LATEST, MANIFEST_LIMIT);
    const m = readManifest(raw.toString('utf8'), this.key);
    const id = m.buildId;
    console.info('[desktop-web] available', id);
    if (id === this.active || this.state.rejected.includes(id)) {
      if (this.state.pending) await this.save({ ...this.state, pending: null });
      return;
    }
    if (id === this.state.pending) return;
    const dest = this.directory(id);
    if (await fs.stat(dest).catch(() => null)) {
      await this.verify(id);
      if (!(await fs.readFile(path.join(dest, 'manifest.json'))).equals(raw))
        throw Error('Build ID reused');
    } else {
      console.info('[desktop-web] downloading', id);
      const stage = path.join(this.root, 'staging', randomUUID());
      try {
        await fs.mkdir(stage, { recursive: true });
        await eachFile(m.files, async (f) => {
          const bytes = await this.get(fileUrl(id, f.path), f.size);
          verifyFile(bytes, f);
          const target = path.join(stage, 'web', f.path);
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.writeFile(target, bytes, { flag: 'wx' });
        });
        await fs.writeFile(path.join(stage, 'manifest.json'), raw);
        await fs.rename(stage, dest);
      } finally {
        await fs.rm(stage, { recursive: true, force: true });
      }
    }
    await this.save({ ...this.state, pending: id });
    console.info('[desktop-web] prepared', id);
  }
}
