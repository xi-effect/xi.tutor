/** Высота нижней панели навигации на мобильных (px). */
export const MOBILE_BOTTOM_BAR_HEIGHT = 64;

/** Страница скачивания десктоп-приложения. */
export const DESKTOP_DOWNLOAD_URL = 'https://sovlium.ru/desktop';

/** Страница доски: /board/:id, /materials/:id/board, /classrooms/:id/boards/:id */
export const isBoardPath = (pathname: string) =>
  /^\/board\/[^/]+/.test(pathname) ||
  /\/boards\/[^/]+/.test(pathname) ||
  /\/board\/?$/.test(pathname);

/** Экран звонка: /call/:id. Список /call панель не скрывает. */
export const isCallPath = (pathname: string) => /^\/call\/[^/]+/.test(pathname);

/** z-index drawer навигации — выше UI доски внутри канваса и нижней панели (z-30). */
export const NAV_DRAWER_Z_CLASS = 'z-50';

/**
 * Класс для DrawerContent в модуле навигации: ширина на весь экран.
 * Отступ над нижней панелью задаётся style в NavigationDrawerContent.
 */
export const DRAWER_CONTENT_ABOVE_BAR_CLASS = 'w-full';
