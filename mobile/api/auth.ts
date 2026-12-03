import { apiClient, setAuthToken } from './client';
import { storage } from '@/services/storage';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: 'CUSTOMER' | 'SELLER' | 'ADMIN' | 'SUPER_ADMIN';
  accountType?: 'CUSTOMER' | 'SELLER';
  accountStatus?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  accountType?: 'CUSTOMER' | 'SELLER';
}

export interface RegisterResponse {
  userId: string;
  status: string;
  message: string;
}

export const authApi = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>('/auth/login', credentials);
    const data = response.data;
    if (data.accessToken) {
      setAuthToken(data.accessToken);
      await storage.saveTokens(data.accessToken, data.refreshToken);
      if (data.user) {
        await storage.saveUser(data.user as unknown as Record<string, unknown>);
      }
    }
    return data;
  },

  async register(payload: RegisterRequest): Promise<RegisterResponse> {
    const body = {
      fullName: payload.fullName,
      email: payload.email,
      password: payload.password,
      accountType: payload.accountType || 'CUSTOMER',
    };
    const response = await apiClient.post<RegisterResponse>('/auth/register', body);
    return response.data;
  },

  async getMe(): Promise<UserProfile> {
    const response = await apiClient.get<UserProfile>('/auth/me');
    return response.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      setAuthToken(null);
      await storage.clearSession();
    }
  },
};
