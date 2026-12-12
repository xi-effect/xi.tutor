import {
  createHash,
  createPrivateKey,
  createPublicKey,
  hkdfSync,
  randomUUID,
  sign,
} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BUILDS,
  download,
  eachFile,
  fileUrl,
  MANIFEST_LIMIT,
  readManifest,
  validId,
} from '../src/web-update/manifest.mjs';
import { verifyFile } from '../src/web-update/cache.mjs';

const [command, manifest, directory, id, tree] = process.argv.slice(2);
const project = new URL('../../xi.web/', import.meta.url);

function signingKey() {
  // Local integration tests can supply an independent PKCS#8 key.
  if (process.env.DESKTOP_WEB_SIGNING_KEY)
    return createPrivateKey(process.env.DESKTOP_WEB_SIGNING_KEY);
  const secret = process.env.SSH_PRIVATE_KEY?.trim().replace(/\r\n/g, '\n');
  if (!secret) throw Error('Missing production deployment credential');
  const seed = hkdfSync(
    'sha256',
    secret,
    'sovlium xi.tutor production',
    'desktop-web ed25519 v1',
    32,
  );
  // RFC 8410 PKCS#8 PrivateKeyInfo wrapping a 32-byte Ed25519 seed.
  return createPrivateKey({
    format: 'der',
    type: 'pkcs8',
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(seed)]),
  });
}

if (command === 'plan') {
  const { publish } = JSON.parse(await fs.readFile(new URL('desktop-web-channel.json', project)));
  if (!validId(publish)) throw Error('Invalid desktop web channel setting');
  const buildId = publish === 'auto' ? process.env.GITHUB_SHA + '-' + randomUUID() : publish;
  if (!validId(buildId)) throw Error('Invalid build ID');
  await fs.appendFile(process.env.GITHUB_OUTPUT, 'mode=' + publish + '\nid=' + buildId + '\n');
} else if (command === 'sign') {
  if (!validId(id)) throw Error('Invalid build ID');
  const output = path.join(tree, id);
  await fs.mkdir(tree, { recursive: true });
  await fs.mkdir(output);
  const files = [];
  async function walk(base) {
    for (const entry of await fs.readdir(path.join(directory, base), { withFileTypes: true })) {
      const name = path.posix.join(base, entry.name);
      if (entry.isDirectory()) await walk(name);
      else {
        if (!entry.isFile()) throw Error('Unsupported file ' + name);
        const bytes = await fs.readFile(path.join(directory, name));
        files.push({
          path: name,
          size: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        });
        const target = path.join(output, 'files', name + '.bin');
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, bytes, { flag: 'wx' });
      }
    }
  }
  await walk('');
  const privateKey = signingKey();
  const publicKey = createPublicKey(privateKey).export({ format: 'pem', type: 'spki' });
  const nativeApi = JSON.parse(await fs.readFile(new URL('desktop-native-api.json', project)));
  const payload = JSON.stringify({ schemaVersion: 1, buildId: id, nativeApi, files });
  const raw = JSON.stringify({
    payload,
    signature: sign(null, Buffer.from(payload), privateKey).toString('base64'),
  });
  readManifest(raw, publicKey, nativeApi.min);
  await fs.writeFile(manifest, raw, { flag: 'wx' });
  await fs.writeFile(path.join(output, 'manifest.json'), raw, { flag: 'wx' });
} else if (command === 'public-key') {
  await fs.writeFile(
    manifest,
    createPublicKey(signingKey()).export({ type: 'spki', format: 'pem' }),
    { flag: 'wx' },
  );
} else if (command === 'verify-live') {
  // Use the archive retrieved through the same public origin as the clients.
  if (!validId(id)) throw Error('Invalid build ID');
  const raw = await download(BUILDS + id + '/manifest.json', MANIFEST_LIMIT);
  const publicKey = await fs.readFile(directory, 'utf8');
  const m = readManifest(
    raw.toString(),
    publicKey,
    JSON.parse(JSON.parse(raw).payload).nativeApi.min,
  );
  if (m.buildId !== id) throw Error('Unexpected published build');
  await eachFile(m.files, async (f) => verifyFile(await download(fileUrl(id, f.path), f.size), f));
  await fs.writeFile(manifest, raw, { flag: 'wx' });
} else throw Error('Unknown publish command');
