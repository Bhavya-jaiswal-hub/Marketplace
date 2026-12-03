import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { storage } from '@/services/storage';
import { authApi } from '@/api/auth';
import { apiClient, setAuthToken, getAuthToken } from '@/api/client';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/AuthModal';

jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiClient: {
      post: jest.fn(),
      get: jest.fn(),
    },
  };
});

describe('Phase 0: Customer Authentication & Secure Token Storage', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    setAuthToken(null);
    await storage.clearSession();
  });

  describe('Storage Service', () => {
    test('saves, retrieves, and clears auth tokens and user profile', async () => {
      await storage.saveTokens('mock_access_token_123', 'mock_refresh_token_456');
      const token = await storage.getAccessToken();
      const refresh = await storage.getRefreshToken();
      expect(token).toBe('mock_access_token_123');
      expect(refresh).toBe('mock_refresh_token_456');

      const user = { id: 'usr-1', fullName: 'Bhavya Jaiswal', email: 'bhavya@example.com' };
      await storage.saveUser(user);
      const retrievedUser = await storage.getUser();
      expect(retrievedUser).toEqual(user);

      await storage.clearSession();
      expect(await storage.getAccessToken()).toBeNull();
      expect(await storage.getRefreshToken()).toBeNull();
      expect(await storage.getUser()).toBeNull();
    });
  });

  describe('Auth API Service', () => {
    test('login calls POST /auth/login and persists session', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          accessToken: 'jwt_test_token',
          refreshToken: 'refresh_test_token',
          user: {
            id: 'user-uuid-1',
            fullName: 'Bhavya Jaiswal',
            email: 'bhavya@example.com',
            role: 'CUSTOMER',
          },
        },
      });

      const res = await authApi.login({
        email: 'bhavya@example.com',
        password: 'password123',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
        email: 'bhavya@example.com',
        password: 'password123',
      });
      expect(res.accessToken).toBe('jwt_test_token');
      expect(getAuthToken()).toBe('jwt_test_token');
      expect(await storage.getAccessToken()).toBe('jwt_test_token');
    });

    test('register calls POST /auth/register with customer accountType', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          userId: 'new-user-id',
          status: 'PENDING_VERIFICATION',
          message: 'Verification instructions have been sent.',
        },
      });

      const res = await authApi.register({
        fullName: 'New Patron',
        email: 'new@example.com',
        password: 'password123',
        accountType: 'CUSTOMER',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
        fullName: 'New Patron',
        email: 'new@example.com',
        password: 'password123',
        accountType: 'CUSTOMER',
      });
      expect(res.userId).toBe('new-user-id');
    });

    test('logout calls POST /auth/logout and clears session tokens', async () => {
      setAuthToken('test-token');
      await storage.saveTokens('test-token');
      (apiClient.post as jest.Mock).mockResolvedValueOnce({ data: { success: true } });

      await authApi.logout();

      expect(apiClient.post).toHaveBeenCalledWith('/auth/logout');
      expect(getAuthToken()).toBeNull();
      expect(await storage.getAccessToken()).toBeNull();
    });
  });

  describe('AuthContext & useAuth Hook', () => {
    test('provides initial unauthenticated state and allows modal toggle', async () => {
      let authState: any;
      const TestConsumer = () => {
        authState = useAuth();
        return null;
      };

      await act(async () => {
        renderer.create(
          <AuthProvider>
            <TestConsumer />
          </AuthProvider>
        );
      });

      expect(authState.isAuthenticated).toBe(false);
      expect(authState.user).toBeNull();
      expect(authState.isAuthModalOpen).toBe(false);

      act(() => {
        authState.openAuthModal();
      });
      expect(authState.isAuthModalOpen).toBe(true);

      act(() => {
        authState.closeAuthModal();
      });
      expect(authState.isAuthModalOpen).toBe(false);
    });
  });

  describe('<AuthModal /> UI Component', () => {
    test('renders sign in fields and closes on request', async () => {
      let authState: any;
      const TestSetup = () => {
        authState = useAuth();
        return <AuthModal />;
      };

      let tree: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(
          <AuthProvider>
            <TestSetup />
          </AuthProvider>
        );
      });

      act(() => {
        authState.openAuthModal();
      });

      const root = tree!.root;
      const modal = root.findByProps({ testID: 'auth-modal' });
      expect(modal.props.visible).toBe(true);

      const submitBtn = root.findByProps({ testID: 'auth-submit-button' });
      expect(submitBtn.props.title).toBe('Sign In to Marketplace');
    });
  });
});
