# xi.electron

Desktop-оболочка sovlium на Electron для **macOS** и **Windows**. Renderer — существующий `apps/xi.web`. Отдельной копии приложения, роутов, доски, редактора, звонков или API-клиентов здесь нет.

```
                    xi.web
        React / Vite / TanStack Router
        tldraw / TipTap / LiveKit / API
                       │
             ┌─────────┴─────────┐
             │                   │
           Browser            Electron
                           macOS / Windows
```

## Зачем Electron

Для macOS/Windows нужна оболочка с полноценным Chromium: `WebContentsView`, перенос одного LiveKit-контекста между окнами, системный screen capture и cookie-origin `https://app.sovlium.ru` при локальном frontend.

## Архитектура

- **main** — окна, session, IPC, permissions, protocol handler, updater stub.
- **preload** — `contextBridge.exposeInMainWorld('sovliumDesktop', …)`. Renderer не получает `ipcRenderer`.
- **renderer** — `apps/xi.web`. Node API в renderer нет.

Безопасность всех sovlium renderer:

- `nodeIntegration: false`
- `contextIsolation: true`
- `sandbox: true`
- `webSecurity: true`

Top-level navigation только на `https://app.sovlium.ru` (и localhost в development). Внешние URL открываются через `shell.openExternal` после проверки схемы.

## Production: локальный frontend + origin app.sovlium.ru

Production **не** делает `loadURL('https://app.sovlium.ru')` как единственный источник UI.

Сборка `xi.web` кладётся в пакет:

```
sovlium.app/Contents/Resources/web/
  index.html
  assets/
  math-bank/
  ...
```

При запуске `session.protocol.handle('https', …)` отдаёт локальные файлы **только** для `app.sovlium.ru`. Остальные HTTPS-запросы идут в Chromium:

```ts
ses.fetch(request, { bypassCustomProtocolHandlers: true });
```

Поэтому `location.origin === 'https://app.sovlium.ru'`, cookie-based auth не переписывается, а само приложение открывается даже если сайт недоступен (offline UI). Интернет нужен для REST, Socket.IO, LiveKit, Yjs/Hocuspocus и файлов.

SPA fallback: navigation routes получают `index.html`; реальные файлы (`/assets`, `/math-bank`, WASM, gzip) читаются с диска. Path traversal блокируется.

Loader не завязан на один каталог:

1. Проверенная версия из `userData/web-cache/builds`
2. Встроенная резервная сборка `Resources/web`

После production-деплоя xi.web оболочка загружает подписанную веб-сборку в фоне и применяет её при следующем запуске. Порядок выпуска, паузы и отката описан в [DESKTOP-WEB.md](DESKTOP-WEB.md).

## Cookies / persist:sovlium

Все sovlium renderer используют одну session:

```ts
session.fromPartition('persist:sovlium');
```

signin → `Set-Cookie` от `api.sovlium.ru` → Chromium Session → REST, Socket.IO, другие окна, перезапуск. HttpOnly cookie не читаются из JS и не гоняются через IPC.

Socket.IO остаётся браузерным клиентом в renderer (`withCredentials: true`). Origin — `https://app.sovlium.ru`.

## Development

Из корня:

```bash
pnpm electron:dev
```

Electron грузит `http://localhost:5173` (Vite HMR `xi.web`). Если dev-сервер уже запущен, оболочка подключается к нему. Авторизация — тот же `.env.local` / `VITE_ENABLE_X_TESTING`, что и у `xi.web`.

Отладочный remote mode (не production default):

```bash
SOVLIUM_ELECTRON_REMOTE_URL=https://app.sovlium.ru pnpm electron:dev
```

## Production build

```bash
pnpm electron:build
pnpm electron:build:macos
pnpm electron:build:macos:universal
pnpm electron:build:windows
```

Сначала собирается `xi.web` в режиме `electron` (`vite build --mode electron`): minify и code splitting как в production, **без** PWA Service Worker.

macOS: DMG и ZIP, arm64 и x64. Universal по-прежнему отдельно: `pnpm electron:build:macos:universal`.  
Windows: NSIS `.exe` x64 (`sovlium-Setup-<version>.exe`), uninstall, AppUserModelId `ru.sovlium.electron.dev`.  
Linux на первом этапе не собирается.

Публикация в GitHub Releases `xi-effect/xi.tutor` (draft, тег `electron-vX.Y.Z`) не изменилась: в `electron-builder.yml` по-прежнему один провайдер `github`. Адрес сервера обновлений записывается в `app-update.yml` хуком `afterPack`, уже после того как electron-builder подготовил файл для GitHub.

```bash
pnpm electron:publish:windows
pnpm electron:publish:macos
```

Обычно это делает `.github/workflows/electron-release.yml` после `git push origin electron-vX.Y.Z`. Версия тега должна совпадать с `apps/xi.electron/package.json`.

Сборки macOS для Intel (x64) и Apple Silicon (arm64) пока без сертификата Developer ID и без нотаризации. В конфигурации стоит ad-hoc подпись (`mac.identity: '-'`). Это не сертификат разработчика и не отключение Gatekeeper. Без ad-hoc подписи скачанное приложение на Apple Silicon часто считается «повреждённым», поэтому обе архитектуры собираются с ней. `gatekeeperAssess: false` только не даёт сборке упасть на проверке, которой неподписанное приложение не проходит. На компьютер пользователя защита macOS не выключается.

Приложение само не меняет настройки безопасности. Первый запуск рассчитан на такой порядок:

1. Скачать DMG с [sovlium.ru/desktop](https://sovlium.ru/desktop).
2. Перенести sovlium в «Программы».
3. Открыть приложение. macOS может сообщить, что не может проверить разработчика.
4. Разрешить запуск средствами системы: «Системные настройки» → «Конфиденциальность и безопасность» → «Всё равно открыть». На более старых версиях macOS — Ctrl-клик по sovlium, затем «Открыть».
5. Пользоваться приложением. Камера, микрофон и запись экрана запрашиваются обычными диалогами системы.

Объяснение этого шага живёт на промостранице: предупреждение Gatekeeper появляется до запуска sovlium.

## Conference WebContentsView

Один Chromium-контекст конференции, один LiveKit Room.

1. Основной `xi.web` в Electron **не** создаёт LiveKit Room.
2. `conference.start({ classroomId })` создаёт `WebContentsView` с маршрутом `/desktop/conference/:classroomId`.
3. React через `ResizeObserver` сообщает `conference.setSlotBounds`.
4. Floating mode **переносит тот же view** в always-on-top окно. View не уничтожается, LiveKit не reconnect'ится.
5. Закрытие floating возвращает view в слот. Explicit Leave уничтожает view.
6. Close главного окна во время звонка: main hide, конференция остаётся в floating.

## Screen share

`navigator.mediaDevices.getDisplayMedia()` + `session.setDisplayMediaRequestHandler` (системный picker где доступен). Панель «Вы демонстрируете экран / Остановить» — изолированное always-on-top окно в main process: без `xi.web`, без `persist:sovlium` и без preload. Stop уходит в conference view событием, LiveKit останавливает трек там.

## Updater

Только packaged main process (`app.isPackaged`). В dev updater не стартует и не мешает занятиям.

Лента — generic provider `https://releases.sovlium.ru/desktop/`. Windows читает `latest.yml`, macOS — `latest-mac.yml`. `downloads.json` принадлежит лендингу и в проверке не участвует. Этот адрес попадает в `app-update.yml` хуком `scripts/write-app-update-yml.mjs`. `setFeedURL` указывает на тот же каталог, так что встроенный файл и runtime не расходятся. Публикация в GitHub остаётся отдельной и по-прежнему кладёт `latest.yml` в draft-релиз.

`latest.yml` / `latest-mac.yml` по-прежнему создаёт electron-builder. Внутри манифеста пути к файлам относительные, поэтому каталог на сервере обновлений совпадает с набором файлов релиза. Версия в интерфейсе — `app.getVersion()`. Короткая сборка — `GITHUB_SHA` / `SOVLIUM_BUILD_SHA`, который `scripts/build-main.mjs` вшивает при сборке. Без SHA показывается «Сборка dev». В runtime git не вызывается.

Автоматическая проверка есть только в packaged-приложении. Один планировщик в main process запускается после `app.whenReady()`: первая проверка через 15 секунд, затем раз в час, и ещё одна после пробуждения компьютера, если с прошлой попытки прошло хотя бы 15 минут. В dev планировщик не стартует. Повторный запрос не создаётся, пока проверка уже идёт, и не создаётся, пока обновление скачивается или уже скачано: прогресс в этом случае не сбрасывается. Повторный ответ о той же версии не показывает баннер заново. Ошибка фоновой проверки пишется в лог и не всплывает в интерфейсе; следующая проверка всё равно придёт по расписанию. Ручная проверка по-прежнему сразу показывает ход и текст ошибки. При выходе таймер и подписка на пробуждение снимаются. На Windows обновление скачивается в фоне. Кнопка «Перезапустить и обновить» запускает установку. При выходе приложение само не ставит обновление (`autoInstallOnAppQuit: false`). SHA-512 из манифеста проверяется всегда. Authenticode на Windows временно не проверяется: `verifyUpdateCodeSignature: false` не записывает `publisherName`, и отсутствие сертификата не отвергает обновление. Когда сертификат появится, верните опцию в `true`: хук сохранит `publisherName`, который electron-builder добавит в файл.

На macOS автоматическая установка неподписанной сборки не вызывается: нет загрузки ZIP/DMG и нет `quitAndInstall()`. Проверка версии через `latest-mac.yml` остаётся. Если версия новее, баннер и раздел «О приложении» показывают её номер и кнопку «Скачать обновление». Кнопка открывает https://sovlium.ru/desktop. После Developer ID и нотаризации включите автоустановку константой `MACOS_AUTOMATIC_UPDATES` в `src/main/updater-feed.ts`.

Уже установленные версии этот адрес из новых исходников не читают. Их код ищет опубликованный (не draft и не pre-release) тег `electron-vX.Y.Z` в GitHub Releases и скачивает `latest.yml` из этого релиза. Переходная версия должна:

1. Собраться обычным CI и попасть в draft GitHub Release, как и раньше.
2. Быть опубликована вручную: пока релиз остаётся draft, старый клиент его не видит.
3. Быть выложена тем же набором файлов, включая `latest.yml` и `latest-mac.yml`, в `https://releases.sovlium.ru/desktop/`.

После этого обновления клиент уже смотрит на новый сервер. Пока где-то остаются старые сборки, публикация GitHub Release нужна: иначе они не получат сборку с новым адресом. Смена URL в репозитории сама по себе их не обновляет.

Ошибка сети, недоступный сервер, отсутствующий или повреждённый манифест, обрыв загрузки и ошибка установки оставляют приложение открытым. При ручной проверке текст: «Не удалось проверить наличие обновлений. Попробуйте ещё раз позже». Фоновая проверка в этом случае только пишет лог. Если на сервере версия ниже установленной, downgrade не предлагается.

В «О приложении» видны установленная версия, пометка «Бета-версия», проверка обновлений, страница загрузки и поддержка https://support.sovlium.ru. Поддержка в меню пользователя на месте. Состояние также показывается баннером: на Windows — «Доступна версия», «Скачать обновление», прогресс и «Перезапустить и обновить»; на macOS — сообщение о ручной установке без кнопки перезапуска.

## IPC

Renderer видит только `window.sovliumDesktop`. Каждый канал типизирован, валидирует аргументы и sender/frame. Произвольный shell/file command недоступен.

Маркеры preload:

- `window.__SOVLIUM_NATIVE__`
- `window.__SOVLIUM_NATIVE_OS__`
- `window.__SOVLIUM_ELECTRON__`
- `window.__SOVLIUM_ELECTRON_SURFACE__` — `main` | `conference`

`common.platform` определяет runtime централизованно: `browser` | `electron`.
