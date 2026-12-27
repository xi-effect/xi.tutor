import { useSyncExternalStore } from 'react';
import { useQuery, type QueryClient, type QueryFunctionContext } from '@tanstack/react-query';
import axios from 'axios';
import { userApiConfig, UserQueryKey } from 'common.api';
import { getAxiosInstance } from 'common.config';
import {
  CURRENT_USER_REQUEST_TIMEOUT_MS,
  currentUserRetryDelay,
  shouldRetryCurrentUserQuery,
} from './authCheckError';

export const currentUserQueryKey = [UserQueryKey.Home] as const;

const currentUserQueryOptions = {
  queryKey: currentUserQueryKey,
  // Не оставляем вход в paused, если сеть пропала между home и единственным повтором.
  networkMode: 'always' as const,
  retry: shouldRetryCurrentUserQuery,
  retryDelay: currentUserRetryDelay,
  retryOnMount: false,
  refetchOnMount: false,
  refetchOnReconnect: true,
};

const fetchCurrentUser = async ({ signal }: QueryFunctionContext) => {
  const axiosInstance = await getAxiosInstance();
  // Отмена могла прийти, пока поднимали axios. Иначе уйдёт второй home уже после logout/login.
  if (signal.aborted) {
    throw new axios.CanceledError();
  }

  const response = await axiosInstance.get(userApiConfig[UserQueryKey.Home].getUrl(), {
    headers: { 'Content-Type': 'application/json' },
    timeout: CURRENT_USER_REQUEST_TIMEOUT_MS,
    signal,
  });
  return response.data;
};

/**
 * useCurrentUser висит и на экране входа (шорткаты, камера, тема).
 * Пока сессии точно нет, общий флаг гасит всех подписчиков — иначе 401 не останавливает повторные home.
 */
let currentUserQueryPaused = false;
const pauseListeners = new Set<() => void>();

const subscribeCurrentUserQuery = (onStoreChange: () => void) => {
  pauseListeners.add(onStoreChange);
  return () => pauseListeners.delete(onStoreChange);
};

const getCurrentUserQueryPaused = () => currentUserQueryPaused;

export const setCurrentUserQueryPaused = (paused: boolean) => {
  if (currentUserQueryPaused === paused) return;
  currentUserQueryPaused = paused;
  pauseListeners.forEach((listener) => listener());
};

/** Обрывает home, стартовавший до куки, чтобы следующий refetch не прилип к его 401. */
export const cancelInFlightCurrentUser = (queryClient: QueryClient) => {
  void queryClient.cancelQueries({ queryKey: currentUserQueryKey });
};

export const useCurrentUser = (disabled?: boolean) => {
  const paused = useSyncExternalStore(
    subscribeCurrentUserQuery,
    getCurrentUserQueryPaused,
    getCurrentUserQueryPaused,
  );
  const { data, isError, isLoading, ...rest } = useQuery({
    ...currentUserQueryOptions,
    enabled: !disabled && !paused,
    queryFn: fetchCurrentUser,
  });

  return {
    data,
    isError,
    isLoading,
    ...rest,
  };
};
