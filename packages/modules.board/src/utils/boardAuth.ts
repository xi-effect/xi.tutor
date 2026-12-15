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

export type BoardAuthEntry = {
  refs: number;
  provider: HocuspocusProvider;
  storageToken: string;
  /** Одно восстановление на отклонённый content_token, общее для всех потребителей сокета. */
  tokenRecovery: CollabRecovery | null;
  /** Токен последней попытки авторизации может отличаться от текущего значения из props. */
  attemptedToken: string;
  authErrors: Set<(error: Error) => void>;
};

export function bindBoardAuth(entry: BoardAuthEntry, ydocId: string) {
  const { provider } = entry;
  const socket = provider.configuration.websocketProvider;
  const fail = (reason: string) => {
    if (!entry.authErrors.size) return;
    const error = reportBoardProblem('yjs-auth', `Authentication failed: ${reason}`, { reason });
    entry.authErrors.forEach((notify) => notify(error));
  };
  provider.on('authenticated', () => {
    entry.tokenRecovery = null;
  });
  provider.on('authenticationFailed', ({ reason }: onAuthenticationFailedParameters) => {
    const rejectedToken = entry.attemptedToken;
    if (rejectedToken !== entry.storageToken) {
      if (!entry.tokenRecovery) void provider.sendToken().catch(() => fail('Token resend failed'));
      return;
    }
    if (entry.tokenRecovery?.token === rejectedToken) return;
    if (entry.tokenRecovery || !isRecoverableCollabAuthReason(reason)) {
      socket.disconnect();
      fail(reason);
      return;
    }
    const recovery = shareCollabRecovery(null, rejectedToken, () =>
      recoverCollabSocket({
        socket,
        rejectedToken,
        ydocId,
        queryClient,
        applyToken: (token) => {
          entry.storageToken = token;
        },
        shouldReconnect: () => entry.refs > 0,
      }),
    );
    entry.tokenRecovery = recovery;
    void recovery.promise.then(
      (outcome) => {
        if (entry.tokenRecovery !== recovery || outcome === 'refreshed') return;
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
