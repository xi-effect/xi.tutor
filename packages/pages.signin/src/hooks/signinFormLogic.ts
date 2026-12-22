import { AxiosError } from 'axios';
import type { UseFormSetError } from 'react-hook-form';
import type { SigninFailureReason, trackUmamiSession } from 'common.utils';
import type { FormData } from '../model/formSchema';

type Translate = (key: string) => string;

export type SigninErrorUi = {
  t: Translate;
  setError: UseFormSetError<FormData>;
  toast: (message: string) => void;
};

function isInternalAppPath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//');
}

/** Куда увести после входа или если сессия уже жива. Внешние URL отбрасываем. */
export function resolveSigninRedirect(
  redirect?: string,
  origin = typeof window !== 'undefined' ? window.location.origin : undefined,
): string {
  if (!redirect) return '/';

  if (isInternalAppPath(redirect)) {
    return redirect;
  }

  try {
    const url = new URL(redirect);
    if (origin && url.origin === origin) {
      const path = `${url.pathname}${url.search}${url.hash}`;
      return isInternalAppPath(path) ? path : '/';
    }
  } catch {
    // не URL — на главную
  }

  return '/';
}

/** Ветвление ошибок входа: setError на поле + toast. */
export function handleSigninError(
  error: unknown,
  ui: SigninErrorUi,
  options?: { isInviteFlow?: boolean },
): SigninFailureReason {
  const { t, setError, toast } = ui;

  if (error instanceof AxiosError) {
    const status = error.response?.status;
    const detail: unknown = error.response?.data?.detail;

    if (
      !status &&
      (error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT)
    ) {
      toast(t('errors.signin_timeout'));
      return 'network_error';
    }

    if (status === 401) {
      if (detail === 'User not found') {
        const message = t('errors.not_found_account');
        setError('email', { message });
        if (!options?.isInviteFlow) {
          toast(message);
        }
        return 'user_not_found';
      }

      if (detail === 'Wrong password') {
        const message = t('errors.not_found_password');
        setError('password', { message });
        toast(message);
        return 'invalid_credentials';
      }

      toast(t('errors.error_signin'));
      return 'invalid_credentials';
    }

    if (status === 422) {
      toast(t('errors.validation_error'));
      return 'unknown';
    }
  }

  toast(t('errors.error_signin'));
  return error instanceof AxiosError && !error.response ? 'network_error' : 'unknown';
}

type TrackUmamiSession = typeof trackUmamiSession;

export type SigninSuccessDeps = {
  login: () => Promise<unknown>;
  trackUmamiSession: TrackUmamiSession;
  navigate: (opts: { to: string }) => void;
  redirect?: string;
};

/** Аналитика не должна задерживать переход после проверки профиля. */
export async function completeSigninSuccess(deps: SigninSuccessDeps): Promise<void> {
  const user = await deps.login();
  if (user) {
    void deps.trackUmamiSession(user as Parameters<TrackUmamiSession>[0], 'signin').catch(() => {
      // Аналитика не влияет на доступ в приложение.
    });
  }

  deps.navigate({ to: resolveSigninRedirect(deps.redirect) });
}
