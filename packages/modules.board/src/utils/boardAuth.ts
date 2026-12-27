import type { HocuspocusProvider, onAuthenticationFailedParameters } from '@hocuspocus/provider';
import { queryClient } from 'common.config';
import {
  isRecoverableCollabAuthReason,
  recoverCollabSocket,
  shareCollabRecovery,
  type CollabRecovery,
} from 'common.services';
import { toast } from 'sonner';
import i18n from 'i18next';
import { reportBoardProblem } from './boardProblem';

const SERVER_RETRY_MS = [1000, 3000];

export type BoardAuthEntry = {
  refs: number;
  provider: HocuspocusProvider;
  storageToken: string;
  /** Одно восстановление на отклонённый content_token, общее для всех потребителей сокета. */
  tokenRecovery: CollabRecovery | null;
  /** Токен последней попытки авторизации может отличаться от текущего значения из props. */
  attemptedToken: string;
  retryAuth?: () => void;
  retryTimer?: ReturnType<typeof setTimeout>;
  authErrors: Set<(error: Error) => void>;
};

export function bindBoardAuth(entry: BoardAuthEntry, ydocId: string) {
  const { provider } = entry;
  const socket = provider.configuration.websocketProvider;
  let attempts = 0;
  let generation = 0;
  const reset = () => {
    generation++;
    attempts = 0;
    clearTimeout(entry.retryTimer);
    entry.retryTimer = undefined;
    entry.tokenRecovery = null;
  };
  const fail = (reason: string) => {
    socket.disconnect();
    entry.tokenRecovery = null;
    if (!entry.authErrors.size) return;
    const error = reportBoardProblem('yjs-auth', `Authentication failed: ${reason}`, { reason });
    entry.authErrors.forEach((notify) => notify(error));
  };
  // Не пересоздаём Y.Doc или store. После reconnect Hocuspocus синхронизирует
  // изменения по векторам состояния, включая правки, сделанные до обрыва.
  const reconnect = (delay: number) => {
    socket.disconnect();
    const current = generation;
    entry.retryTimer = setTimeout(async () => {
      entry.retryTimer = undefined;
      if (!entry.refs || current !== generation) return;
      if (socket.shouldConnect) return;
      if (socket.status !== 'disconnected') {
        fail('Socket close timed out');
        return;
      }
      try {
        await socket.connect();
      } catch {
        if (entry.refs && current === generation) fail('Socket reconnect failed');
      }
    }, delay);
  };
  entry.retryAuth = () => {
    if (!entry.refs || entry.retryTimer !== undefined || socket.shouldConnect) return;
    reset();
    reconnect(socket.status === 'disconnected' ? 0 : SERVER_RETRY_MS[0]);
  };
  provider.on('authenticated', reset);
  provider.on('authenticationFailed', ({ reason }: onAuthenticationFailedParameters) => {
    if (!entry.refs || entry.retryTimer !== undefined) return;
    const rejectedToken = entry.attemptedToken;
    if (rejectedToken !== entry.storageToken) {
      if (entry.tokenRecovery) return;
      const current = generation;
      const token = entry.storageToken;
      void provider.sendToken().catch(() => {
        if (
          current !== generation ||
          !entry.refs ||
          entry.tokenRecovery ||
          entry.retryTimer !== undefined ||
          token !== entry.storageToken
        )
          return;
        fail('Token resend failed');
      });
      return;
    }
    if (entry.tokenRecovery?.token === rejectedToken) return;
    if (reason === 'Server Error' && attempts < SERVER_RETRY_MS.length) {
      reconnect(SERVER_RETRY_MS[attempts++]);
      return;
    }
    // Для отсутствующего документа перепроверяем storage-item один раз.
    // recoverCollabSocket принимает новый токен только для того же ydoc_id.
    if (
      entry.tokenRecovery ||
      !(reason === 'YDoc not found' || isRecoverableCollabAuthReason(reason))
    ) {
      fail(reason);
      return;
    }
    const current = generation;
    const recovery = shareCollabRecovery(null, rejectedToken, () =>
      recoverCollabSocket({
        socket,
        rejectedToken,
        ydocId,
        queryClient,
        applyToken: (token) => {
          entry.storageToken = token;
        },
        shouldReconnect: () => current === generation && entry.refs > 0,
      }),
    );
    entry.tokenRecovery = recovery;
    void recovery.promise.then(
      (outcome) => {
        if (entry.tokenRecovery !== recovery || outcome === 'refreshed') return;
        // Пока GET выполнялся, другой потребитель этого же Y.Doc мог получить
        // новый токен. Сохраняем ограничение в одну попытку до authenticated.
        if (
          outcome === 'denied' &&
          entry.refs &&
          entry.storageToken &&
          entry.storageToken !== rejectedToken
        ) {
          reconnect(0);
          return;
        }
        entry.tokenRecovery = null;
        if (outcome === 'cancelled') return;
        fail(reason);
        if (entry.authErrors.size) toast(i18n.t('toast.collabAccessError', { ns: 'board' }));
      },
      () => {
        if (entry.tokenRecovery !== recovery) return;
        entry.tokenRecovery = null;
        fail('Socket reconnect failed');
      },
    );
  });
}
