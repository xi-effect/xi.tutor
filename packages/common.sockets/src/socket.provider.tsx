import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import { socketClient } from './socket.client';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  connect: () => void;
  disconnect: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

interface SocketProviderProps {
  children: ReactNode;
  autoConnect?: boolean;
  isAuthenticated?: boolean;
}

/**
 * Провайдер для работы с Socket.IO
 */
export const SocketProvider = ({
  children,
  autoConnect = true,
  isAuthenticated = false,
}: SocketProviderProps) => {
  const [socket, setSocket] = useState<Socket | null>(socketClient.getSocket());
  const [isConnected, setIsConnected] = useState<boolean>(socketClient.isConnected());

  const connect = useCallback(() => {
    if (!isAuthenticated) return;
    const instance = socketClient.connect();
    setSocket(instance);
    setIsConnected(instance.connected);
  }, [isAuthenticated]);

  const disconnect = useCallback(() => {
    socketClient.disconnect();
    setSocket(null);
    setIsConnected(false);
  }, []);

  useEffect(() => {
    const unsubscribeConnect = socketClient.on('connect', () => setIsConnected(true));
    const unsubscribeDisconnect = socketClient.on('disconnect', () => setIsConnected(false));

    return () => {
      unsubscribeConnect();
      unsubscribeDisconnect();
      socketClient.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      disconnect();
    } else if (autoConnect) {
      connect();
    }
  }, [autoConnect, connect, disconnect, isAuthenticated]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        connect,
        disconnect,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

/**
 * Хук для использования контекста сокетов
 */
export const useSocket = (): SocketContextType => {
  const context = useContext(SocketContext);

  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }

  return context;
};
