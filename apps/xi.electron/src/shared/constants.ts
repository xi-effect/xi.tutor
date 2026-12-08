export const PRODUCT_NAME = 'sovlium';

/**
 * Generic electron-updater directory.
 * `latest.yml`, `latest-mac.yml`, installers and blockmaps live here together.
 * `downloads.json` is for the landing page and is not part of this feed.
 * The same value is copied in `scripts/update-feed-url.mjs` for app-update.yml.
 */
export const DESKTOP_UPDATE_FEED_URL = 'https://releases.sovlium.ru/desktop/';

/** Public page where a macOS user downloads the next DMG. */
export const DESKTOP_DOWNLOAD_PAGE_URL = 'https://sovlium.ru/desktop';

export const APP_ID = 'ru.sovlium.electron.dev';
export const PARTITION = 'persist:sovlium';
export const APP_ORIGIN = 'https://app.sovlium.ru';
export const APP_HOST = 'app.sovlium.ru';
export const DEEP_LINK_SCHEME = 'sovlium';

export const DEFAULT_WINDOW = {
  width: 1280,
  height: 800,
  minWidth: 1024,
  minHeight: 640,
} as const;

export const FLOATING_CONFERENCE = {
  width: 380,
  height: 316,
  minWidth: 280,
  minHeight: 196,
} as const;

export const PIP_CHROME_HEIGHT = 36;

/** Must match `CALL_OVERLAY_FRAME_NAME` in common.platform electronCallOverlay.ts. */
export const CALL_OVERLAY_FRAME_NAME = 'sovlium-call-overlay';

/** Frame-name prefixes; must match common.platform electronShareAnnotations.ts. */
export const SHARE_ANNOTATION_CANVAS_FRAME_NAME = 'sovlium-share-annotation-canvas';
export const SHARE_ANNOTATION_TOOLBAR_FRAME_NAME = 'sovlium-share-annotation-toolbar';
export const SHARE_ANNOTATION_TOOLBAR_SIZE = { width: 520, height: 52 } as const;
/** The toolbar window follows its content, within these limits. */
export const SHARE_ANNOTATION_TOOLBAR_LIMITS = {
  minWidth: 280,
  maxWidth: 720,
  maxHeight: 420,
} as const;
