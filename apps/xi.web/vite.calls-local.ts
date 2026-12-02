/**
 * HMR для linked @xipkg/calls-* из соседнего репозитория xi.calls.
 * Эталон: xi.calls/docs/migrations/xi-tutor-examples/vite.calls-local.ts
 */
import path from 'node:path';
import fs from 'node:fs';
import type { UserConfig } from 'vite';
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

function markerIsLink(filePath: string): boolean {
  try {
    return fs.readFileSync(filePath, 'utf8').trim() === 'link';
  } catch {
    return false;
  }
}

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
  const drawMarker = path.resolve(appDir, '../../packages/modules.board/.local-draw');
  if (markerIsLink(drawMarker) && fs.existsSync(drawEntry)) {
    allow.push(path.resolve(appDir, '../../../ibodr'));
    aliases.push({ find: /^@ibodr\/draw$/, replacement: drawEntry });
    exclude.push('@ibodr/draw');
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
