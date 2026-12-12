import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Session } from 'electron';
import { APP_HOST } from '../shared/constants';
import { verifyFile, type SignedFile } from '../web-update/cache.mjs';

type Inventory = ReadonlyMap<string, SignedFile>;

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.gz': 'application/gzip',
  '.br': 'application/br',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.onnx': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.data': 'application/octet-stream',
};

const FILE_EXT_RE =
  /\.(?:js|mjs|cjs|css|json|wasm|map|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|otf|eot|txt|html|gz|br|mp3|wav|mp4|webm|onnx|bin|data)$/i;

function isInsideRoot(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function mimeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (filePath.toLowerCase().endsWith('.json.gz')) return 'application/gzip';
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

function isAssetLike(pathname: string): boolean {
  if (pathname.startsWith('/assets/')) return true;
  if (pathname.startsWith('/math-bank/')) return true;
  if (pathname.startsWith('/task-bank/')) return true;
  if (pathname.startsWith('/emoji/')) return true;
  return FILE_EXT_RE.test(pathname);
}

function decodePathname(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

export function resolveLocalPath(bundleRoot: string, pathname: string): string | null {
  const decoded = decodePathname(pathname);
  const relative = decoded.replace(/^\/+/, '');
  const target = path.resolve(bundleRoot, relative);
  if (!isInsideRoot(bundleRoot, target)) return null;
  return target;
}

function scriptPolicy(html: string): string {
  const hashes = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter((match) => match[1])
    .map(
      (match) =>
        "'sha256-" +
        createHash('sha256').update(match[1].replace(/\r\n?/g, '\n')).digest('base64') +
        "'",
    );
  return [
    `script-src 'self' 'wasm-unsafe-eval' ${hashes.join(' ')}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');
}

function fileResponse(filePath: string, signed?: SignedFile): Response {
  const body = fs.readFileSync(filePath);
  if (signed) verifyFile(body, signed);
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': mimeFor(filePath),
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': scriptPolicy(
        filePath.endsWith('.html') ? body.toString('utf8') : '',
      ),
    },
  });
}

function notFound(): Response {
  return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
}

export function serveWebRequest(
  bundleRoot: string,
  requestUrl: URL,
  inventory?: Inventory,
): Response {
  const pathname = requestUrl.pathname === '/' ? '/index.html' : requestUrl.pathname;

  const direct = resolveLocalPath(bundleRoot, pathname);
  const signed = direct
    ? inventory?.get(path.relative(bundleRoot, direct).split(path.sep).join('/'))
    : undefined;
  if (direct && (!inventory || signed) && fs.existsSync(direct) && fs.statSync(direct).isFile()) {
    return fileResponse(direct, signed);
  }

  if (isAssetLike(pathname)) {
    return notFound();
  }

  const index = path.join(bundleRoot, 'index.html');
  if (fs.existsSync(index)) {
    return fileResponse(index, inventory?.get('index.html'));
  }

  return notFound();
}

export function createAppOriginHandler(ses: Session, bundleRoot: string, inventory?: Inventory) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (url.hostname !== APP_HOST) {
      return ses.fetch(request, { bypassCustomProtocolHandlers: true });
    }
    if (url.origin !== 'https://' + APP_HOST) return notFound();
    if (/^\/(?:api|socket\.io)(?:\/|$)/.test(url.pathname)) {
      if (request.mode === 'navigate' || request.destination) return notFound();
      const response = await ses.fetch(request, {
        bypassCustomProtocolHandlers: true,
        redirect: 'error',
      });
      const headers = new Headers(response.headers);
      // Data from a network endpoint must never become executable app-origin code.
      headers.set('x-content-type-options', 'nosniff');
      headers.set('content-security-policy', "sandbox; default-src 'none'");
      if (/javascript|ecmascript|html|xml|wasm/i.test(headers.get('content-type') ?? '')) {
        headers.set('content-type', 'application/octet-stream');
      }
      return new Response(response.body, { status: response.status, headers });
    }
    if (!['GET', 'HEAD'].includes(request.method)) return notFound();
    return serveWebRequest(bundleRoot, url, inventory);
  };
}
