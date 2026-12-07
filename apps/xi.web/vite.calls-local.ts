/**
 * HMR для linked @xipkg/calls-* из соседнего репозитория xi.calls.
 * Эталон: xi.calls/docs/migrations/xi-tutor-examples/vite.calls-local.ts
 */
import path from 'node:path';
import fs from 'node:fs';
import esbuild from 'esbuild';
import type { Plugin, UserConfig } from 'vite';
import { searchForWorkspaceRoot } from 'vite';

export type CallsDepsModeT = 'npm' | 'link';

/** Читает режим из packages/modules.calls/.calls-deps-mode (по умолчанию npm) */
export const readCallsDepsMode = (appDir: string): CallsDepsModeT => {
  const modeFile = path.resolve(appDir, '../../packages/modules.calls/.calls-deps-mode');

  try {
    const mode = fs.readFileSync(modeFile, 'utf8').trim();
    return mode === 'link' ? 'link' : 'npm';
  } catch {
    return 'npm';
  }
};

export const CALLS_PACKAGES = [
  '@xipkg/calls',
  '@xipkg/calls-chat',
  '@xipkg/calls-compactview',
  '@xipkg/calls-config',
  '@xipkg/calls-hooks',
  '@xipkg/calls-providers',
  '@xipkg/calls-risehand',
  '@xipkg/calls-store',
  '@xipkg/calls-types',
  '@xipkg/calls-ui',
  '@xipkg/calls-utils',
] as const;

/** Транзитивные runtime-deps calls-пакетов — пре-бандлим сразу, иначе Vite
 *  дооптимизирует их при первом заходе на ВКС и ломает lazy-import layout. */
export const CALLS_RUNTIME_DEPS = [
  'livekit-client',
  '@livekit/components-react',
  '@livekit/components-core',
  '@livekit/track-processors',
  '@livekit/krisp-noise-filter',
  '@dnd-kit/core',
  '@dnd-kit/modifiers',
  '@dnd-kit/utilities',
  '@react-hook/latest',
  'framer-motion',
  'zustand',
  'driver.js',
] as const;

const IBODR_SOURCE = /[/\\]ibodr[/\\]/;
const IBODR_SCRIPT = /\.[cm]?tsx?$/;
const libraryDefineCache = new Map<string, Record<string, string>>();

/** tsup подставляет это при сборке. Без него собранный registerDrawLibraryVersion бросает ошибку. */
function drawLibraryDefine(file: string): Record<string, string> {
  let dir = path.dirname(file);
  const root = path.parse(dir).root;

  while (dir !== root) {
    const pkgJsonPath = path.join(dir, 'package.json');
    const cached = libraryDefineCache.get(pkgJsonPath);
    if (cached) return cached;

    if (fs.existsSync(pkgJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8')) as {
          name?: string;
          version?: string;
        };
        if (pkg.name?.startsWith('@ibodr/')) {
          const define = {
            'globalThis.DRAW_LIBRARY_NAME': JSON.stringify(pkg.name),
            'globalThis.DRAW_LIBRARY_VERSION': JSON.stringify(pkg.version ?? '0.0.0'),
            'globalThis.DRAW_LIBRARY_MODULES': JSON.stringify('esm'),
            'globalThis.DRAW_LIBRARY_IS_BUILD': JSON.stringify(true),
          };
          libraryDefineCache.set(pkgJsonPath, define);
          return define;
        }
      } catch {
        // чужой или битый package.json — ищем выше
      }
    }

    dir = path.dirname(dir);
  }

  return {};
}

function markerIsLink(filePath: string): boolean {
  try {
    return fs.readFileSync(filePath, 'utf8').trim() === 'link';
  } catch {
    return false;
  }
}

/**
 * Исходники ibodr написаны с legacy-декораторами (`@bind`, `@computed`).
 * React Compiler гоняет Babel по всему графу вне node_modules и падает на этом синтаксисе,
 * а Rolldown оставляет декораторы как есть. esbuild снимает их так же, как сборка пакета.
 */
export function localIbodrSourcePlugin(): Plugin {
  return {
    name: 'local-ibodr-decorators',
    enforce: 'pre',
    async transform(code, id) {
      const file = id.split('?', 1)[0] ?? id;
      if (!IBODR_SOURCE.test(file) || !IBODR_SCRIPT.test(file)) return null;

      const result = await esbuild.transform(code, {
        loader: file.endsWith('tsx') ? 'tsx' : 'ts',
        format: 'esm',
        target: 'es2022',
        jsx: 'automatic',
        sourcemap: true,
        sourcefile: file,
        define: drawLibraryDefine(file),
      });

      return {
        code: result.code,
        map: result.map || null,
      };
    },
  };
}

export const localIbodrBabelExclude = [
  /[/\\]node_modules[/\\]/,
  /^\0rolldown\/runtime\.js$/,
  IBODR_SOURCE,
];

/**
 * Подключает исходники соседних репозиториев, не записывая link: в package.json.
 * Маркеры лежат в .gitignore: packages/modules.calls/.local-source и
 * packages/modules.board/.local-draw. В файле должно быть слово link.
 */
export const localLibrarySourceConfig = (
  appDir: string,
  options: { includeCalls: boolean },
): UserConfig | null => {
  const aliases: { find: RegExp; replacement: string }[] = [];
  const allow: string[] = [];
  const exclude: string[] = [];

  if (options.includeCalls) {
    const callsRoot = path.resolve(appDir, '../../../xi.calls');
    const marker = path.resolve(appDir, '../../packages/modules.calls/.local-source');
    if (markerIsLink(marker) && fs.existsSync(path.join(callsRoot, 'packages/calls/index.ts'))) {
      allow.push(callsRoot);
      for (const pkg of [...CALLS_PACKAGES].sort((left, right) => right.length - left.length)) {
        const folder =
          pkg === '@xipkg/calls' ? 'calls' : pkg.replace('@xipkg/', '').replace('calls-', 'calls.');
        aliases.push({
          find: new RegExp(`^${pkg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`),
          replacement: path.join(callsRoot, 'packages', folder, 'index.ts'),
        });
        exclude.push(pkg);
      }
    }
  }

  const drawEntry = path.resolve(appDir, '../../../ibodr/packages/draw/src/index.ts');
  const editorEntry = path.resolve(appDir, '../../../ibodr/packages/editor/src/index.ts');
  const drawMarker = path.resolve(appDir, '../../packages/modules.board/.local-draw');
  if (markerIsLink(drawMarker) && fs.existsSync(drawEntry)) {
    allow.push(path.resolve(appDir, '../../../ibodr'));
    aliases.push({ find: /^@ibodr\/draw$/, replacement: drawEntry });
    exclude.push('@ibodr/draw');
    if (fs.existsSync(editorEntry)) {
      aliases.push({ find: /^@ibodr\/editor$/, replacement: editorEntry });
      exclude.push('@ibodr/editor');
    }
  }

  if (aliases.length === 0) return null;

  return {
    resolve: { alias: aliases },
    optimizeDeps: { exclude },
    server: {
      fs: { allow },
    },
  };
};

/** @param appDir — __dirname из apps/xi.web (где лежит vite.config.ts) */
export const callsLocalDevConfig = (appDir: string): UserConfig => {
  // apps/xi.web → xi.tutor → xi.effect → xi.calls
  const xiCallsRoot = path.resolve(appDir, '../../../xi.calls');
  const callsPackagesRoot = path.join(xiCallsRoot, 'packages');

  return {
    resolve: {
      conditions: ['development', 'import'],
      dedupe: ['react', 'react-dom', 'react/jsx-runtime'],
      preserveSymlinks: false,
      // calls-ui импортирует Switch из switcher@3; в xi.tutor hoisted switcher@4 (Switcher).
      // Длинные имена раньше короткого `@xipkg/calls`, иначе префикс перехватывает calls-ui.
      alias: [
        ...[...CALLS_PACKAGES]
          .sort((left, right) => right.length - left.length)
          .map((pkg) => ({
            find: pkg,
            replacement: path.join(
              callsPackagesRoot,
              pkg === '@xipkg/calls'
                ? 'calls'
                : pkg.replace('@xipkg/', '').replace('calls-', 'calls.'),
            ),
          })),
        {
          find: '@xipkg/switcher',
          replacement: path.join(xiCallsRoot, 'node_modules/@xipkg/switcher'),
        },
      ],
    },
    optimizeDeps: {
      exclude: [...CALLS_PACKAGES],
      entries: ['index.html', '../../packages/modules.calls/index.ts'],
    },
    server: {
      fs: {
        allow: [searchForWorkspaceRoot(appDir), callsPackagesRoot, xiCallsRoot],
      },
      watch: {
        ignored: ['**/node_modules/**', '!**/node_modules/@xipkg/**'],
      },
    },
  };
};
