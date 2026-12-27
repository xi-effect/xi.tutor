import { expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('@sentry/browser', () => ({
  ...sdk,
  browserTracingIntegration: vi.fn(),
  replayIntegration: vi.fn(),
}));
vi.mock('common.env', () => ({ env: { VITE_BUGSINK_DSN: 'test' } }));
vi.mock('modules.board/problems', () => ({ setBoardProblemReporter: vi.fn() }));
vi.mock('common.utils', async () => ({
  ...(await import('../../../../packages/common.utils/src/callProblem')),
  isStaleChunkError: () => false,
}));
import { initBugsink } from './bugsink';
import { reportCallProblem } from '../../../../packages/common.utils/src/callProblem';

it('передаёт release, исходное исключение и контекст звонка без потери сетевых ошибок', () => {
  vi.stubGlobal('window', {
    location: { hostname: 'app.test', pathname: '/classrooms/123/boards/456' },
  });
  vi.stubEnv('VITE_APP_RELEASE', 'sovlium-web@test');
  try {
    initBugsink();
    const [config] = sdk.init.mock.calls[0];
    expect(config.release).toBe('sovlium-web@test');
    const error = new Error('Failed to fetch');
    reportCallProblem(error, 'camera', 'connected');
    const [original, context] = sdk.captureException.mock.calls[0];
    expect(original).toBe(error);
    expect(context.tags).toEqual({ call_operation: 'camera', connection_state: 'connected' });
    for (const tags of [
      context.tags,
      { board_problem: 'yjs-auth' },
      { board_problem: 'yjs-hydrate' },
    ]) {
      const event = { tags };
      expect(config.beforeSend(event, { originalException: error })).toBe(event);
    }
    const rejection = {
      exception: {
        values: [
          {
            type: 'UnhandledRejection',
            value: 'Non-Error promise rejection captured with value: undefined',
          },
        ],
      },
      breadcrumbs: [
        { category: 'xhr', data: { status_code: 403, url: '/private' } },
        { category: 'ui.input', message: 'private' },
        { category: 'fetch', data: { status_code: 200 } },
      ],
    };
    expect(config.beforeSend(rejection, {}).tags).toEqual({
      rejection_surface: 'board',
      last_ui_action: 'ui.input',
      last_http_failure: '403',
    });
    expect(config.beforeSend({}, { originalException: error })).toBeNull();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
