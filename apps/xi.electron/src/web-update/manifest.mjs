import { createPublicKey, verify } from 'node:crypto';

export const API_VERSION = 1;
export const LATEST = 'https://app.sovlium.ru/desktop-web/latest.html';
export const BUILDS = 'https://app.sovlium.ru/assets/desktop-web/';
export const fileUrl = (id, name) => BUILDS + id + '/files/' + name + '.bin';
export const MANIFEST_LIMIT = 4 * 1024 * 1024;
export const validId = (id) =>
  typeof id === 'string' &&
  /^[a-z0-9][a-z0-9-]{0,95}$/.test(id) &&
  !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(id);

export function readManifest(raw, key, api = API_VERSION) {
  if (Buffer.byteLength(raw) > MANIFEST_LIMIT) throw Error('Oversized manifest');
  const { payload, signature } = JSON.parse(raw);
  if (
    typeof payload !== 'string' ||
    typeof signature !== 'string' ||
    !/^[A-Za-z0-9+/]{86}==$/.test(signature) ||
    Buffer.from(signature, 'base64').toString('base64') !== signature ||
    createPublicKey(key).asymmetricKeyType !== 'ed25519' ||
    !verify(null, Buffer.from(payload), key, Buffer.from(signature, 'base64'))
  ) {
    throw Error('Invalid manifest signature');
  }
  const m = JSON.parse(payload);
  if (m.schemaVersion !== 1 || !validId(m.buildId)) throw Error('Invalid schema or build ID');
  const { min, max } = m.nativeApi ?? {};
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || min > api || max < api)
    throw Error('Incompatible native API');
  if (!Array.isArray(m.files) || m.files.length > 20000) throw Error('Invalid inventory');
  const paths = new Set();
  let total = 0;
  for (const { path, size, sha256 } of m.files) {
    if (
      typeof path !== 'string' ||
      path.length > 240 ||
      path
        .split('/')
        .some(
          (part) =>
            !/^[a-z0-9_-][a-z0-9_.-]*$/i.test(part) ||
            part.endsWith('.') ||
            /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part),
        ) ||
      paths.has(path.toLowerCase()) ||
      !Number.isSafeInteger(size) ||
      size < 0 ||
      size > 256 * 1024 ** 2 ||
      typeof sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(sha256)
    ) {
      throw Error('Invalid file inventory');
    }
    paths.add(path.toLowerCase());
    total += size;
  }
  if (!m.files.some((f) => f.path === 'index.html') || total > 1024 ** 3)
    throw Error('Invalid bundle');
  return m;
}

// Bound the decoded body even for chunked or compressed responses.
export async function download(url, limit) {
  if (url !== LATEST && !(url.startsWith(BUILDS) && new URL(url).href === url))
    throw Error('Invalid feed URL');
  const response = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw Error('HTTP ' + response.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw Error('Response exceeds size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

export async function eachFile(files, operation) {
  const iterator = files.values();
  let failure;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      try {
        for (const item of iterator) {
          if (failure) break;
          await operation(item);
        }
      } catch (error) {
        failure = error;
      }
    }),
  );
  if (failure) throw failure;
}
