import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
  const socket = {
    status: 'connected',
    shouldConnect: true,
    disconnect: vi.fn(() => {
      socket.status = 'disconnected';
      socket.shouldConnect = false;
    }),
    connect: vi.fn(async () => {
      socket.status = 'connected';
      socket.shouldConnect = true;
    }),
  };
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
  const reject = (reason = 'permission-denied') =>
    handlers.get('authenticationFailed')!({ reason });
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
  it('не отключает уже авторизованную доску при поздней ошибке отправки токена', async () => {
    const { entry, provider, reject, socket, handlers, main } = setup();
    entry.storageToken = 'fresh';
    provider.sendToken.mockRejectedValueOnce(new Error('closed'));
    reject();
    handlers.get('authenticated')!({ reason: '' });
    await Promise.resolve();
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(main).not.toHaveBeenCalled();
  });

  it('использует обновлённый токен доски, если запрос восстановления не дал токена', async () => {
    vi.useFakeTimers();
    const { entry, reject, socket, main } = setup();
    mocks.recover.mockImplementationOnce(async () => {
      socket.disconnect();
      return 'denied';
    });
    reject();
    entry.storageToken = 'fresh';
    await entry.tokenRecovery?.promise;
    await vi.runAllTimersAsync();
    expect(socket.connect).toHaveBeenCalledOnce();
    expect(main).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
    entry.attemptedToken = 'fresh';
    reject();
    expect(main).toHaveBeenCalledOnce();
    expect(mocks.recover).toHaveBeenCalledOnce();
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

  afterEach(() => {
    vi.useRealTimers();
  });

  it('позволяет повторить подключение после сбоя connect с активным shouldConnect', async () => {
    vi.useFakeTimers();
    const { entry, reject, socket, main } = setup();
    socket.connect.mockImplementationOnce(async () => {
      socket.shouldConnect = true;
      throw new Error('offline');
    });
    reject('Server Error');
    await vi.runAllTimersAsync();
    expect(main).toHaveBeenCalledOnce();
    entry.retryAuth?.();
    await vi.runAllTimersAsync();
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });

  it('Server Error: ждёт 1 и 3 секунды, затем даёт повторить вручную без второго сокета', async () => {
    vi.useFakeTimers();
    const { entry, reject, socket, main, pip, handlers } = setup();
    reject('Server Error');
    reject('Server Error');
    await vi.advanceTimersByTimeAsync(999);
    expect(socket.connect).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.connect).toHaveBeenCalledOnce();
    reject('Server Error');
    await vi.advanceTimersByTimeAsync(2999);
    expect(socket.connect).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.connect).toHaveBeenCalledTimes(2);
    expect(main).not.toHaveBeenCalled();
    reject('Server Error');
    await vi.runAllTimersAsync();
    expect(socket.connect).toHaveBeenCalledTimes(2);
    expect(main).toHaveBeenCalledOnce();
    expect(pip).toHaveBeenCalledOnce();
    expect(mocks.recover).not.toHaveBeenCalled();
    entry.retryAuth?.();
    entry.retryAuth?.();
    await vi.runAllTimersAsync();
    expect(socket.connect).toHaveBeenCalledTimes(3);
    handlers.get('authenticated')!({ reason: '' });
    reject('Server Error');
    await vi.advanceTimersByTimeAsync(1000);
    expect(socket.connect).toHaveBeenCalledTimes(4);
  });

  it.each(['release', 'authenticated'])('отменяет отложенное подключение при %s', async (mode) => {
    vi.useFakeTimers();
    const { entry, handlers, reject, socket } = setup();
    reject('Server Error');
    if (mode === 'release') entry.refs = 0;
    else handlers.get('authenticated')!({ reason: '' });
    await vi.runAllTimersAsync();
    expect(socket.connect).not.toHaveBeenCalled();
    expect(mocks.report).not.toHaveBeenCalled();
  });

  it('для YDoc not found перепроверяет тот же документ один раз', async () => {
    mocks.recover.mockResolvedValue('refreshed');
    const { entry, reject, main } = setup();
    reject('YDoc not found');
    reject('YDoc not found');
    await entry.tokenRecovery?.promise;
    expect(mocks.recover).toHaveBeenCalledWith(
      expect.objectContaining({ ydocId: 'doc', rejectedToken: 'old' }),
    );
    expect(main).not.toHaveBeenCalled();
    entry.attemptedToken = entry.storageToken = 'fresh';
    reject('YDoc not found');
    expect(mocks.recover).toHaveBeenCalledOnce();
    expect(main).toHaveBeenCalledOnce();
  });

  it('не делает автоматический повтор для окончательного отказа', () => {
    const { reject, socket, main } = setup();
    reject('Forbidden');
    expect(mocks.recover).not.toHaveBeenCalled();
    expect(socket.connect).not.toHaveBeenCalled();
    expect(main).toHaveBeenCalledOnce();
  });
});
