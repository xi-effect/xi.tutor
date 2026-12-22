import { useCallback } from 'react';
import { authApiConfig, AuthQueryKey } from 'common.api';
import { env } from 'common.env';
import { getAxiosInstance } from 'common.config';
import { normalizeEmail } from 'common.utils';
import { useNetworkAuthIntegration } from '../network/useNetworkAuthIntegration';

const SIGNIN_REQUEST_TIMEOUT_MS = 12_000;

export const useSignin = () => {
  const { handleAuthError } = useNetworkAuthIntegration();

  const signin = useCallback(
    async (email: string, password: string) => {
      try {
        const axiosInst = await getAxiosInstance();
        const response = await axiosInst({
          method: authApiConfig[AuthQueryKey.Signin].method,
          url: authApiConfig[AuthQueryKey.Signin].getUrl(),
          data: { email: normalizeEmail(email), password },
          timeout: SIGNIN_REQUEST_TIMEOUT_MS,
          headers: {
            'Content-Type': 'application/json',
            'X-Testing': !env.VITE_ENABLE_X_TESTING ? 'false' : env.VITE_ENABLE_X_TESTING,
          },
        });

        return response;
      } catch (err) {
        console.error('Ошибка при выполнении запроса:', err);
        handleAuthError(err);
        throw err;
      }
    },
    [handleAuthError],
  );

  return { signin };
};
