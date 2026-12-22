import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ConfigEnv,
  defineConfig,
  loadEnv,
  mergeConfig,
  searchForWorkspaceRoot,
  type Plugin,
} from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import Inspect from 'vite-plugin-inspect';

import {
  CALLS_PACKAGES,
  CALLS_RUNTIME_DEPS,
  callsLocalDevConfig,
  localIbodrBabelExclude,
  localIbodrSourcePlugin,
  localLibrarySourceConfig,
  readCallsDepsMode,
} from './vite.calls-local.ts';
import { paddleOcrCjsInteropPlugin } from './vite.paddleocr.ts';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const bankStaticRoot = path.resolve(appDir, '../xi.static/public');

const serveLocalBankStatic = (): Plugin => ({
  name: 'serve-local-bank-static',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const pathname = req.url?.split('?')[0] ?? '';
      if (!pathname.startsWith('/math-bank/') && !pathname.startsWith('/task-bank/')) {
        next();
        return;
      }

      let relative = pathname.slice(1);
      try {
        relative = decodeURIComponent(relative);
      } catch {
        next();
        return;
      }
      if (relative.includes('..')) {
        next();
        return;
      }

      const filePath = path.resolve(bankStaticRoot, relative);
      const rootPrefix = bankStaticRoot.endsWith(path.sep)
        ? bankStaticRoot
        : `${bankStaticRoot}${path.sep}`;
      if (
        !filePath.startsWith(rootPrefix) ||
        !fs.existsSync(filePath) ||
        !fs.statSync(filePath).isFile()
      ) {
        next();
        return;
      }

      res.setHeader(
        'Content-Type',
        filePath.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/gzip',
      );
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(filePath).pipe(res);
    });
  },
});

// Не по префиксу `dist-`: так Rolldown называет и обычные вендорные чанки
// (у (app)/_layout их ~1.4MB), без preload они грузятся цепочкой.
const isHeavyOcrAsset = (filePath: string) =>
  /paddleocr|opencv|onnxruntime|ort\.bundle|ort-wasm|worker-entry/i.test(filePath);

function webRelease(mode: string) {
  const env = loadEnv(mode, appDir, '');
  const explicit = env.VITE_APP_RELEASE?.trim();
  if (explicit) return explicit;
  let revision = env.GITHUB_SHA || env.CI_COMMIT_SHA;
  if (!revision) {
    try {
      revision = execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: appDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      // Сборка из архива без .git.
      revision = 'build-' + Date.now();
    }
  }
  return 'sovlium-web@' + revision;
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }: ConfigEnv) => {
  const bankStaticOrigin = (
    loadEnv(mode, appDir, '').VITE_BANK_STATIC_ORIGIN || 'https://app-static.sovlium.ru'
  ).replace(/\/$/, '');
  const bankAssetPattern = new RegExp(
    `^${bankStaticOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/(?:math-bank|task-bank)/.+\\.(?:json|gz)$`,
  );
  const callsDepsMode = readCallsDepsMode(appDir);
  const useCallsLink = mode === 'development' && callsDepsMode === 'link';
  const isElectron = mode === 'electron';
  const shouldMinify = mode === 'production' || isElectron;

  /**
   * Диагностика production build.
   *
   * Запуск:
   * VITE_BUILD_INSPECT=1 pnpm run build
   *
   * В CI достаточно добавить:
   * VITE_BUILD_INSPECT: "1"
   */
  const enableBuildInspect = command === 'build' && process.env.VITE_BUILD_INSPECT === '1';

  const importConditions: string[] = ['import', 'module', 'browser', 'default'];

  const resolveConditions: string[] = useCallsLink ? ['development', 'import'] : importConditions;

  const config = {
    define: {
      'import.meta.env.VITE_APP_RELEASE': JSON.stringify(webRelease(mode)),
    },
    /**
     * vite-plugin-inspect v12 использует Vite DevTools.
     *
     * withApp нужен, чтобы после успешного build получить
     * статический inspector в `.vite-inspect`.
     */
    devtools: enableBuildInspect
      ? {
          build: {
            withApp: true,
          },
        }
      : false,

    plugins: [
      serveLocalBankStatic(),
      paddleOcrCjsInteropPlugin(),

      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true,
      }),

      localIbodrSourcePlugin(),

      react(),

      // useForm из @xipkg/form компилятор не считает react-hook-form и мемоизирует watch().
      // В рендере форм нужен useWatch, иначе значения залипают на defaultValues.
      // Исходники ibodr исключены: там legacy-декораторы, их разбирает localIbodrSourcePlugin.
      babel({
        presets: [reactCompilerPreset()],
        exclude: localIbodrBabelExclude,
      }),

      tailwindcss(),

      !isElectron &&
        VitePWA({
          registerType: 'autoUpdate',
          injectRegister: 'auto',
          devOptions: {
            enabled: false,
          },
          manifest: {
            id: '/',
            name: 'sovlium',
            short_name: 'sovlium',
            description: 'web application for sovlium.ru',
            theme_color: '#ffffff',
            background_color: '#ffffff',
            display: 'standalone',
            start_url: '/',
            icons: [
              {
                src: '/web-app-manifest-192x192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/web-app-manifest-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any maskable',
              },
            ],
          },

          workbox: {
            skipWaiting: true,
            clientsClaim: true,
            cleanupOutdatedCaches: true,
            // null затирает дефолт плагина 'index.html'. Иначе Workbox регистрирует
            // NavigationRoute раньше runtimeCaching и всегда отдаёт precache HTML.
            // После деплоя это старый index.html с уже удалёнными hashed-чанками.
            navigateFallback: null,
            // Запрос документа стартует параллельно с запуском service worker.
            navigationPreload: true,
            // index.html не прекешируем: precache с directoryIndex отдаёт '/' из кэша
            // даже без navigateFallback.
            globPatterns: ['**/*.{js,css,ico,png,svg,webmanifest}'],
            globIgnores: [
              '**/*paddleocr*',
              '**/*opencv*',
              '**/*onnxruntime*',
              '**/*ort-wasm*',
              '**/*ort.bundle*',
              '**/*worker-entry*',
              '**/emoji/svg/**',

              // PaddleOCR: hashed `dist-*.js` или крупные `index-*.js`
              // не должны попадать в precache.
              '**/assets/dist-*.js',

              '**/math-bank/**',
              '**/task-bank/**',
            ],

            // Ниже ~6–24MB чанков OCR: иначе они снова попадут
            // в precache под именем index-*.js.
            maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
            runtimeCaching: [
              {
                // Документ только из сети. Кэш HTML после деплоя ссылается на
                // удалённые чанки, а на мобильных service worker чаще отдаёт его
                // из-за оборвавшегося первого запроса.
                urlPattern: ({ request }: { request: Request }) => request.mode === 'navigate',
                handler: 'NetworkOnly',
              },
              {
                handler: 'NetworkOnly',
                urlPattern: /\/deployments\/.*/,
                method: 'GET',
              },
              {
                // Иконки эмодзи попадают в кэш только когда реально
                // запрошены и переиспользуются при следующих визитах.
                urlPattern: /\/emoji\/svg\/.*\.svg$/,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'emoji-icons',
                  expiration: {
                    maxEntries: 2000,
                    maxAgeSeconds: 60 * 60 * 24 * 30,
                  },
                },
              },
              {
                urlPattern: bankAssetPattern,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'math-bank-assets',
                  expiration: {
                    maxEntries: 40,
                    maxAgeSeconds: 60 * 60 * 24 * 30,
                  },
                },
              },
            ],
          },
        }),

      /**
       * Включаем только диагностическим env.
       *
       * После успешного build создаст `.vite-inspect`,
       * где можно посмотреть module graph и plugin transforms.
       */
      enableBuildInspect &&
        Inspect({
          build: true,
        }),
    ].filter(Boolean),

    build: {
      chunkSizeWarningLimit: 1000,
      minify: shouldMinify,
      outDir: isElectron ? 'build-electron' : 'build',
      sourcemap: mode === 'debug',
      reportCompressedSize: false,

      /**
       * Встроенная диагностика Rolldown.
       *
       * bundlerTimings:
       *   ищет дорогие plugin hooks / callbacks.
       *
       * largeBarrelModules:
       *   отдельно ищет патологически большие barrel-файлы.
       *
       * sourcemapBroken:
       *   полезно для плагинов, трансформирующих код.
       */
      rolldownOptions: enableBuildInspect
        ? {
            checks: {
              bundlerTimings: true,
              largeBarrelModules: true,
              sourcemapBroken: true,
            },
          }
        : undefined,

      // Без modulepreload зависимости lazy-роутов грузятся цепочкой (у (app)/_layout
      // 4–5 последовательных запросов), а роутер всё это время рисует пустой экран.
      // Тяжёлые OCR-ассеты исключаем: вместе с service worker они подвешивают
      // module graph на iOS/Safari.
      modulePreload: {
        resolveDependencies: (_filename: string, deps: string[]) =>
          deps.filter((dep) => !isHeavyOcrAsset(dep)),
      },
    },

    optimizeDeps: {
      rolldownOptions: {
        transform: {
          target: 'es2020',
        },
        resolve: {
          conditionNames: useCallsLink
            ? ['development', 'import', 'module', 'browser', 'default']
            : importConditions,
        },
      },

      include: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'sonner',
        'i18next',
        'react-i18next',
        'motion',
        'motion/react',
        ...(useCallsLink ? CALLS_RUNTIME_DEPS : []),
      ],

      exclude: ['@paddleocr/paddleocr-js'],
    },

    server: {
      hmr: {
        timeout: 30_000,
        overlay: false,
      },

      fs: {
        allow: [searchForWorkspaceRoot(process.cwd()), '../../packages'],
      },
    },

    resolve: {
      alias: {
        // mathlive exports only nested browser.production/development;
        // Vite conditions here omit those, so the package entry
        // can fail in `vite build`.
        mathlive: path.resolve(
          searchForWorkspaceRoot(process.cwd()),
          'node_modules/mathlive/mathlive.min.mjs',
        ),
      },

      conditions: resolveConditions,

      preserveSymlinks: false,

      dedupe: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'sonner',
        '@tanstack/react-router',
        '@tanstack/router-core',
        '@tanstack/react-store',
        'livekit-client',
        '@livekit/components-react',
        '@livekit/components-core',
        ...CALLS_PACKAGES,
      ],
    },

    css: {
      devSourcemap: false,
    },
  };

  const callsLocal = useCallsLink ? callsLocalDevConfig(appDir) : null;
  const librarySource =
    mode === 'development'
      ? localLibrarySourceConfig(appDir, { includeCalls: !useCallsLink })
      : null;
  const baseConfig = librarySource ? mergeConfig(config, librarySource) : config;

  if (!callsLocal) {
    return baseConfig;
  }

  return mergeConfig(baseConfig, {
    ...callsLocal,

    optimizeDeps: {
      ...config.optimizeDeps,
      ...callsLocal.optimizeDeps,
      include: config.optimizeDeps.include,
    },
  });
});
