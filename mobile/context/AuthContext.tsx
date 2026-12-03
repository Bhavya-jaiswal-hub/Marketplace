import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  authApi,
  UserProfile,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
} from '@/api/auth';
import { setAuthToken } from '@/api/client';
import { storage } from '@/services/storage';

export interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  // Bootstrap session from SecureStore on startup
  const bootstrapSession = useCallback(async () => {
    try {
      const storedToken = await storage.getAccessToken();
      const storedUser = await storage.getUser<UserProfile>();

      if (storedToken) {
        setToken(storedToken);
        setAuthToken(storedToken);

        if (storedUser) {
          setUser(storedUser);
        }

        // Validate session with backend /auth/me
        try {
          const freshUser = await authApi.getMe();
          setUser(freshUser);
          await storage.saveUser(freshUser as unknown as Record<string, unknown>);
        } catch {
          // If token expired and couldn't refresh, clear
          // Note: don't clear if network error offline
        }
      }
    } catch {
      // Storage error fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = async (credentials: LoginRequest) => {
    setIsLoading(true);
    try {
      const response = await authApi.login(credentials);
      setToken(response.accessToken);
      setUser(response.user);
      closeAuthModal();
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload: RegisterRequest) => {
    return await authApi.register(payload);
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await authApi.logout();
    } finally {
      setToken(null);
      setUser(null);
      setIsLoading(false);
    }
  };

  const refreshProfile = async () => {
    try {
      const freshUser = await authApi.getMe();
      setUser(freshUser);
      await storage.saveUser(freshUser as unknown as Record<string, unknown>);
    } catch {
      // silent
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
