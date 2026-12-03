import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import { onlineManager } from '@tanstack/react-query';

export interface NetworkContextValue {
  isConnected: boolean;
  isInternetReachable: boolean;
  isOffline: boolean;
  setOfflineStatus: (offline: boolean) => void;
}

const NetworkContext = createContext<NetworkContextValue>({
  isConnected: true,
  isInternetReachable: true,
  isOffline: false,
  setOfflineStatus: () => {},
});

export const useNetworkStatus = (): NetworkContextValue => useContext(NetworkContext);

export interface NetworkProviderProps {
  children: React.ReactNode;
  initialOffline?: boolean;
}

export const NetworkProvider: React.FC<NetworkProviderProps> = ({
  children,
  initialOffline = false,
}) => {
  const [isOffline, setIsOffline] = useState<boolean>(initialOffline);

  const setOfflineStatus = useCallback((offline: boolean) => {
    setIsOffline(offline);
    onlineManager.setOnline(!offline);
  }, []);

  // Sync TanStack Query onlineManager whenever isOffline changes
  useEffect(() => {
    onlineManager.setOnline(!isOffline);
  }, [isOffline]);

  // Web and browser event listeners for online/offline detection
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => setOfflineStatus(false);
      const handleOffline = () => setOfflineStatus(true);

      // Check current navigator status on mount
      if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
        setOfflineStatus(!navigator.onLine);
      }

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, [setOfflineStatus]);

  const value: NetworkContextValue = {
    isConnected: !isOffline,
    isInternetReachable: !isOffline,
    isOffline,
    setOfflineStatus,
  };

  return (
    <NetworkContext.Provider value={value}>
      {children}
    </NetworkContext.Provider>
  );
};
