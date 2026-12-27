import * as Sentry from '@sentry/browser';
import type { ErrorEvent, EventHint } from '@sentry/browser';
import { env } from 'common.env';
import { isStaleChunkError, setCallProblemReporter } from 'common.utils';
import { setBoardProblemReporter } from 'modules.board/problems';

/**
 * Проверяет, является ли ошибка CORS ошибкой
 */
const isCorsError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }

  const errorMessage = error.message.toLowerCase();
  const errorName = error.name.toLowerCase();

  // Проверяем типичные признаки CORS ошибок
  const corsIndicators = [
    'cors',
    'cross-origin',
    'failed to fetch',
    'networkerror',
    'network error',
    'access-control-allow-origin',
    'preflight',
    "no 'access-control-allow-origin'",
  ];

  return corsIndicators.some(
    (indicator) => errorMessage.includes(indicator) || errorName.includes(indicator),
  );
};

/**
 * Получает HTTP статус код из ошибки
 */
const getHttpStatus = (event: ErrorEvent, hint: EventHint): number | null => {
  const originalException = hint.originalException;

  // Проверяем AxiosError напрямую
  if (
    originalException &&
    typeof originalException === 'object' &&
    'response' in originalException
  ) {
    const axiosError = originalException as { response?: { status?: number } };
    if (axiosError.response?.status) {
      return axiosError.response.status;
    }
  }

  // Проверяем в контексте ответа
  const responseStatus = event.contexts?.response?.status_code;
  if (responseStatus) {
    return responseStatus;
  }

  // Проверяем в extra данных
  const extra = event.extra as { response?: { status?: number } } | undefined;
  if (extra?.response?.status) {
    return extra.response.status;
  }

  // Проверяем в tags
  if (event.tags?.status_code) {
    return event.tags.status_code as number;
  }

  return null;
};

/**
 * Проверяет, является ли ошибка HTTP ошибкой с кодом 401
 */
const is401Error = (event: ErrorEvent, hint: EventHint): boolean => {
  const status = getHttpStatus(event, hint);
  if (status === 401) {
    return true;
  }

  // Проверяем в сообщении об ошибке
  const exception = event.exception?.values?.[0];
  if (exception?.value) {
    const errorMessage = exception.value.toLowerCase();
    if (errorMessage.includes('401') || errorMessage.includes('unauthorized')) {
      return true;
    }
  }

  return false;
};

/**
 * Проверяет, является ли ошибка некритичной HTTP ошибкой (4xx кроме 401)
 */
const isNonCritical4xxError = (event: ErrorEvent, hint: EventHint): boolean => {
  const status = getHttpStatus(event, hint);
  // Исключаем 4xx ошибки (кроме 401, которое уже обрабатывается отдельно)
  // 404, 403, 400 и т.д. обычно не критичны для мониторинга
  if (status && status >= 400 && status < 500 && status !== 401) {
    return true;
  }
  return false;
};

/**
 * Проверяет, является ли ошибка ошибкой регистрации Service Worker
 */
const isServiceWorkerError = (event: ErrorEvent, hint: EventHint): boolean => {
  const originalException = hint.originalException;

  // Проверяем сообщение об ошибке
  const exception = event.exception?.values?.[0];
  if (exception?.value) {
    const errorMessage = exception.value.toLowerCase();
    // Проверяем типичные признаки ошибок Service Worker
    if (
      errorMessage.includes('rejected') ||
      errorMessage.includes('serviceworker') ||
      errorMessage.includes('service worker') ||
      errorMessage.includes('registerSW')
    ) {
      return true;
    }
  }

  // Проверяем в исходном исключении
  if (originalException instanceof Error) {
    const errorMessage = originalException.message.toLowerCase();
    const errorStack = originalException.stack?.toLowerCase() || '';
    if (
      errorMessage.includes('rejected') ||
      errorMessage.includes('serviceworker') ||
      errorMessage.includes('service worker') ||
      errorStack.includes('registerSW') ||
      errorStack.includes('serviceworker')
    ) {
      return true;
    }
  }

  return false;
};

/** Хост считается локальной разработкой — с него не отправляем события в Bugsink */
const isLocalhost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
};

/**
 * Фильтр для исключения определённых ошибок из отправки в BUGSINK
 */
const beforeSend = (event: ErrorEvent, hint: EventHint): ErrorEvent | null => {
  if (isLocalhost()) {
    return null; // не отправляем ошибки с localhost
  }

  const originalException = hint.originalException;

  if (isStaleChunkError(originalException)) {
    return null;
  }

  // Если библиотека отклонила Promise без причины, у события нет стека.
  // Не добавляем в теги адреса, текст ввода и идентификаторы пользователя.
  if (
    event.exception?.values?.some(
      (item) => item.type === 'UnhandledRejection' && item.value?.endsWith('with value: undefined'),
    )
  ) {
    const path = window.location.pathname;
    const crumbs = event.breadcrumbs ?? [];
    const action = [...crumbs]
      .reverse()
      .find(
        ({ category }) =>
          category === 'ui.click' || category === 'ui.input' || category === 'navigation',
      );
    const failed = [...crumbs]
      .reverse()
      .find(
        ({ category, data }) =>
          (category === 'xhr' || category === 'fetch') &&
          typeof data?.status_code === 'number' &&
          data.status_code >= 400,
      );
    event.tags = {
      ...event.tags,
      rejection_surface: /\/boards?(?:\/|$)/.test(path)
        ? 'board'
        : path.includes('/call/')
          ? 'call'
          : 'other',
      last_ui_action: action?.category ?? 'unknown',
      last_http_failure: failed ? String(failed.data?.status_code) : 'none',
    };
  }

  // Отказ операции во время урока важен и при сетевой ошибке или 4xx.
  if (
    event.tags?.call_operation ||
    ['yjs-auth', 'yjs-hydrate'].includes(String(event.tags?.board_problem))
  ) {
    return event;
  }

  // Исключаем CORS ошибки
  if (isCorsError(originalException)) {
    return null; // Не отправляем CORS ошибки
  }

  // Исключаем 401 ошибки
  if (is401Error(event, hint)) {
    return null; // Не отправляем 401 ошибки
  }

  // Исключаем некритичные 4xx ошибки (404, 403, 400 и т.д.)
  if (isNonCritical4xxError(event, hint)) {
    return null; // Не отправляем некритичные клиентские ошибки
  }

  // Исключаем ошибки регистрации Service Worker
  // Эти ошибки часто возникают, когда SW уже зарегистрирован или браузер блокирует регистрацию
  if (isServiceWorkerError(event, hint)) {
    return null; // Не отправляем ошибки Service Worker
  }

  return event;
};

/**
 * Инициализация BUGSINK (Sentry-совместимый SDK)
 */
export const initBugsink = () => {
  if (isLocalhost()) {
    return; // не инициализируем Bugsink на localhost — не засоряем трекер ошибками разработки
  }

  const dsn = env.VITE_BUGSINK_DSN;
  if (!dsn) {
    console.warn('BUGSINK DSN не указан (VITE_BUGSINK_DSN). Мониторинг ошибок отключен.');
    return;
  }

  const desktop = (
    window as Window & { __SOVLIUM_WEB_BUILD__?: { buildId: string; shellVersion: string } }
  ).__SOVLIUM_WEB_BUILD__;
  Sentry.init({
    initialScope: desktop
      ? { tags: { web_build: desktop.buildId, desktop_version: desktop.shellVersion } }
      : undefined,
    dsn,
    release: import.meta.env.VITE_APP_RELEASE,
    environment: env.DEV ? 'development' : 'production',
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: false,
        blockAllMedia: false,
      }),
    ],
    // Performance Monitoring - минимизируем до 1% транзакций в production
    tracesSampleRate: env.DEV ? 1.0 : 0.01,
    // Session Replay - минимизируем до 1% сессий в production
    replaysSessionSampleRate: env.DEV ? 1.0 : 0.01,
    // Реплеи при ошибках - оставляем 100% для эффективной отладки
    replaysOnErrorSampleRate: 1.0,
    // Сэмплирование ошибок — отправляем все ошибки
    sampleRate: 1.0,
    // Фильтр ошибок перед отправкой
    beforeSend,
  });

  setCallProblemReporter((error, operation, state) => {
    Sentry.captureException(error, {
      tags: { call_operation: operation, connection_state: state },
    });
  });

  setBoardProblemReporter((problem) => {
    Sentry.captureException(problem, {
      tags: { board_problem: problem.area },
      extra: problem.details,
    });
  });
};
