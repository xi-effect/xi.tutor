import { describe, it, expect, vi, beforeEach } from 'vitest';
import { bindBoardAuth, type BoardAuthEntry } from '../boardAuth';
const mocks = vi.hoisted(() => ({
  recover: vi.fn(),
  report: vi.fn(() => new Error('auth')),
  toast: vi.fn(),
}));
vi.mock('common.config', () => ({ queryClient: {} }));
vi.mock('common.services', () => ({
  isRecoverableCollabAuthReason: (reason: string) => reason === 'permission-denied',
  recoverCollabSocket: mocks.recover,
  shareCollabRecovery: (_: unknown, token: string, start: () => Promise<unknown>) => ({
    token,
    promise: start(),
  }),
}));
vi.mock('../boardProblem', () => ({ reportBoardProblem: mocks.report }));
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('i18next', () => ({ default: { t: () => 'auth' } }));

function setup() {
  const handlers = new Map<string, (args: { reason: string }) => void>();
  const socket = { disconnect: vi.fn() };
  const provider = {
    configuration: { websocketProvider: socket },
    sendToken: vi.fn(async () => {}),
    on: (key: string, fn: (args: { reason: string }) => void) => handlers.set(key, fn),
  };
  const main = vi.fn(),
    pip = vi.fn();
  const entry: BoardAuthEntry = {
    provider: provider as unknown as BoardAuthEntry['provider'],
    refs: 2,
    attemptedToken: 'old',
    storageToken: 'old',
    tokenRecovery: null,
    authErrors: new Set([main, pip]),
  };
  bindBoardAuth(entry, 'doc');
  const reject = () => handlers.get('authenticationFailed')!({ reason: 'permission-denied' });
  return { entry, main, pip, provider, socket, reject, handlers };
}
describe('авторизация общей доски', () => {
  beforeEach(() => vi.clearAllMocks());
  it('один refresh и одно уведомление для двух потребителей', async () => {
    mocks.recover.mockResolvedValue('denied');
    const { entry, main, pip, reject } = setup();
    reject();
    reject();
    await entry.tokenRecovery?.promise;
    expect(mocks.recover).toHaveBeenCalledTimes(1);
    expect(mocks.report).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(main).toHaveBeenCalledOnce();
    expect(pip).toHaveBeenCalledOnce();
  });
  it('повторно отправляет актуальный токен при запоздалом отказе', () => {
    const { entry, provider, reject, socket } = setup();
    entry.storageToken = 'fresh';
    reject();
    expect(provider.sendToken).toHaveBeenCalledOnce();
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(mocks.recover).not.toHaveBeenCalled();
  });
  it('не зацикливает refresh при повторном отказе и снимает блокировку после успеха', async () => {
    mocks.recover.mockResolvedValue('refreshed');
    const { entry, reject, socket, handlers } = setup();
    reject();
    await entry.tokenRecovery?.promise;
    entry.storageToken = entry.attemptedToken = 'new';
    reject();
    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(mocks.recover).toHaveBeenCalledOnce();
    handlers.get('authenticated')!({ reason: '' });
    reject();
    expect(mocks.recover).toHaveBeenCalledTimes(2);
  });
});
