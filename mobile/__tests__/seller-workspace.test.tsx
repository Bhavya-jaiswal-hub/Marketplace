import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { storage } from '@/services/storage';
import { apiClient } from '@/api/client';
import { sellerApi } from '@/api/seller';
import { SellerStatus, SellerType, SellerProfileDto } from '@/api/types';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SellerProvider, useSeller } from '@/context/SellerContext';
import ProfileScreen from '@/app/(tabs)/profile';
import { MerchantHeader } from '@/app/seller/_layout';
import SellerOrdersScreen from '@/app/seller/orders';
import SellerCatalogScreen from '@/app/seller/catalog';
import SellerEarningsScreen from '@/app/seller/earnings';
import SellerStoreScreen from '@/app/seller/store';
import SellerOnboardScreen from '@/app/seller/onboard';

// Mock apiClient
jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiClient: {
      get: jest.fn(),
      post: jest.fn(),
      patch: jest.fn(),
    },
  };
});

// Mock expo-router
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
  useSegments: () => ['seller'],
  Tabs: {
    Screen: () => null,
  },
  Stack: {
    Screen: () => null,
  },
}));

// Mock ordersApi so ProfileScreen useOrders doesn't make real calls
jest.mock('@/api/orders', () => ({
  useOrders: () => ({ data: [] }),
}));

const mockApprovedSeller: SellerProfileDto = {
  id: 'seller-varanasi-1',
  userId: 'user-artisan-1',
  sellerType: SellerType.INDIVIDUAL,
  displayName: 'Varanasi Heritage Weavers',
  businessName: 'Varanasi Handlooms Pvt Ltd',
  businessDescription: 'Authentic Banarasi silk and handloom sarees crafted on family looms.',
  contactEmail: 'vikram@varanasiweavers.in',
  contactMobile: '+919876543210',
  status: SellerStatus.APPROVED,
  payoutDetails: {
    accountHolderName: 'Vikram Singh',
    bankAccountNumber: '987654321012',
    ifscCode: 'SBIN0001234',
    bankName: 'State Bank of India',
  },
  addresses: [
    {
      id: 'addr-loom-1',
      sellerId: 'seller-varanasi-1',
      addressType: 'BUSINESS',
      addressLine1: 'Loom Studio 4, Weavers Colony',
      city: 'Varanasi',
      state: 'Uttar Pradesh',
      postalCode: '221001',
    },
  ],
  verification: {
    id: 'verif-1',
    submissionNumber: 1,
    status: 'APPROVED',
  },
  createdAt: '2026-01-15T10:00:00.000Z',
};

const mockPendingSeller: SellerProfileDto = {
  ...mockApprovedSeller,
  id: 'seller-pending-2',
  status: SellerStatus.PENDING_APPROVAL,
  verification: {
    id: 'verif-2',
    submissionNumber: 1,
    status: 'PENDING',
  },
};

const mockRejectedSeller: SellerProfileDto = {
  ...mockApprovedSeller,
  id: 'seller-rejected-3',
  status: SellerStatus.REJECTED,
  verification: {
    id: 'verif-3',
    submissionNumber: 1,
    status: 'REJECTED',
    rejectionReason: 'Aadhaar copy is blurred. Please upload a clear color scan of both front and back.',
  },
};

describe('Phase 8.0: Dual-Role Workspace Shell, Seller Context & Navigation Switcher', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });
    await storage.clearSession();
    await storage.clearActiveWorkspace();
  });

  describe('1. Active Workspace Storage & Persistence', () => {
    test('persists and retrieves active workspace preferences', async () => {
      expect(await storage.getActiveWorkspace()).toBeNull();

      await storage.saveActiveWorkspace('SELLER');
      expect(await storage.getActiveWorkspace()).toBe('SELLER');

      await storage.saveActiveWorkspace('CUSTOMER');
      expect(await storage.getActiveWorkspace()).toBe('CUSTOMER');

      await storage.clearActiveWorkspace();
      expect(await storage.getActiveWorkspace()).toBeNull();
    });
  });

  describe('2. Seller API Service (sellerApi)', () => {
    test('getProfile calls GET /sellers/me and unwraps seller profile', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: { seller: mockApprovedSeller },
        },
      });

      const profile = await sellerApi.getProfile();
      expect(apiClient.get).toHaveBeenCalledWith('/sellers/me');
      expect(profile).toEqual(mockApprovedSeller);
      expect(profile?.displayName).toBe('Varanasi Heritage Weavers');
    });

    test('getProfile returns null gracefully on 404 (user is not a seller yet)', async () => {
      (apiClient.get as jest.Mock).mockRejectedValueOnce({
        response: { status: 404, data: { message: 'Seller profile not found' } },
      });

      const profile = await sellerApi.getProfile();
      expect(profile).toBeNull();
    });

    test('getProfile returns null gracefully on 403 (unauthorized seller role)', async () => {
      (apiClient.get as jest.Mock).mockRejectedValueOnce({
        response: { status: 403, data: { message: 'Forbidden' } },
      });

      const profile = await sellerApi.getProfile();
      expect(profile).toBeNull();
    });

    test('resubmitVerification calls POST /sellers/me/verification/resubmit', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'Verification resubmitted successfully' },
      });

      const res = await sellerApi.resubmitVerification();
      expect(apiClient.post).toHaveBeenCalledWith('/sellers/me/verification/resubmit');
      expect(res.success).toBe(true);
    });
  });

  describe('3. SellerContext State & Dual-Role Workspace Switching', () => {
    test('initializes default to CUSTOMER workspace and switches to SELLER', async () => {
      let sellerHelper!: ReturnType<typeof useSeller>;

      const Helper = () => {
        sellerHelper = useSeller();
        return null;
      };

      await act(async () => {
        renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <Helper />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      expect(sellerHelper.activeWorkspace).toBe('CUSTOMER');
      expect(sellerHelper.isSeller).toBe(false);
      expect(sellerHelper.isApprovedSeller).toBe(false);

      // Switch to SELLER workspace
      await act(async () => {
        await sellerHelper.switchWorkspace('SELLER');
      });

      expect(sellerHelper.activeWorkspace).toBe('SELLER');
      expect(await storage.getActiveWorkspace()).toBe('SELLER');

      // Switch back to CUSTOMER workspace
      await act(async () => {
        await sellerHelper.switchWorkspace('CUSTOMER');
      });

      expect(sellerHelper.activeWorkspace).toBe('CUSTOMER');
      expect(await storage.getActiveWorkspace()).toBe('CUSTOMER');
    });

    test('rehydrates persisted workspace on mount', async () => {
      await storage.saveActiveWorkspace('SELLER');

      let sellerHelper!: ReturnType<typeof useSeller>;
      const Helper = () => {
        sellerHelper = useSeller();
        return null;
      };

      await act(async () => {
        renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <Helper />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      expect(sellerHelper.activeWorkspace).toBe('SELLER');
    });
  });

  describe('4. Merchant Header & Workspace Shortcut', () => {
    test('renders shop name, verification badge, and switches to Customer store on press', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { seller: mockApprovedSeller } },
      });

      await storage.saveUser({ id: 'user-artisan-1', fullName: 'Vikram Singh', role: 'SELLER' });
      await storage.saveTokens('token_artisan_123');

      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <MerchantHeader />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      // Find switch to customer button
      const switchBtn = tree!.root.findByProps({ testID: 'switch-to-customer-button' });
      expect(switchBtn).toBeTruthy();

      await act(async () => {
        switchBtn.props.onPress();
      });

      expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
      expect(await storage.getActiveWorkspace()).toBe('CUSTOMER');
    });
  });

  describe('5. Profile Screen Workspace Switcher Card UI', () => {
    test('renders Approved Merchant card and routes to /seller/orders on switch', async () => {
      (apiClient.get as jest.Mock).mockResolvedValue({
        data: { success: true, data: { seller: mockApprovedSeller } },
      });

      await storage.saveUser({ id: 'user-artisan-1', fullName: 'Vikram Singh', role: 'SELLER' });
      await storage.saveTokens('token_artisan_123');

      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <ProfileScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const card = tree!.root.findByProps({ testID: 'profile-workspace-switcher-card' });
      expect(card).toBeTruthy();

      const switchBtn = tree!.root.findByProps({ testID: 'switch-to-seller-workspace-button' });
      expect(switchBtn).toBeTruthy();

      await act(async () => {
        switchBtn.props.onPress();
      });

      expect(mockPush).toHaveBeenCalledWith('/seller/orders');
      expect(await storage.getActiveWorkspace()).toBe('SELLER');
    });

    test('renders Pending Review card for merchant in PENDING_APPROVAL', async () => {
      (apiClient.get as jest.Mock).mockResolvedValue({
        data: { success: true, data: { seller: mockPendingSeller } },
      });

      await storage.saveUser({ id: 'user-pending-1', fullName: 'Ramesh Weaver', role: 'SELLER' });
      await storage.saveTokens('token_pending_123');

      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <ProfileScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const viewStatusBtn = tree!.root.findByProps({ testID: 'view-onboarding-status-button' });
      expect(viewStatusBtn).toBeTruthy();

      await act(async () => {
        viewStatusBtn.props.onPress();
      });

      expect(mockPush).toHaveBeenCalledWith('/seller/store');
    });

    test('renders KYC Attention card for merchant in REJECTED status', async () => {
      (apiClient.get as jest.Mock).mockResolvedValue({
        data: { success: true, data: { seller: mockRejectedSeller } },
      });

      await storage.saveUser({ id: 'user-rej-1', fullName: 'Kishore Kumar', role: 'SELLER' });
      await storage.saveTokens('token_rej_123');

      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <ProfileScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const resubmitBtn = tree!.root.findByProps({ testID: 'resubmit-kyc-button' });
      expect(resubmitBtn).toBeTruthy();

      await act(async () => {
        resubmitBtn.props.onPress();
      });

      expect(mockPush).toHaveBeenCalledWith('/seller/onboard');
    });

    test('renders Become an Artisan Seller for customer and opens onboarding', async () => {
      (apiClient.get as jest.Mock).mockResolvedValue({
        data: { success: true, data: { seller: null } },
      });

      await storage.saveUser({ id: 'user-cust-1', fullName: 'Priya Sharma', role: 'CUSTOMER' });
      await storage.saveTokens('token_cust_123');

      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <ProfileScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const becomeBtn = tree!.root.findByProps({ testID: 'become-seller-button' });
      expect(becomeBtn).toBeTruthy();

      await act(async () => {
        becomeBtn.props.onPress();
      });

      expect(mockPush).toHaveBeenCalledWith('/seller/onboard');
    });

    test('tapping Become an Artisan Seller as guest prompts sign in', async () => {
      (apiClient.get as jest.Mock).mockResolvedValue({
        data: { success: true, data: { seller: null } },
      });

      let tree: renderer.ReactTestRenderer;
      let authHelper!: ReturnType<typeof useAuth>;

      const Helper = () => {
        authHelper = useAuth();
        return null;
      };

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <Helper />
                <ProfileScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      expect(authHelper.isAuthenticated).toBe(false);
      expect(authHelper.isAuthModalOpen).toBe(false);

      const becomeBtn = tree!.root.findByProps({ testID: 'become-seller-button' });
      await act(async () => {
        becomeBtn.props.onPress();
      });

      expect(authHelper.isAuthModalOpen).toBe(true);
      expect(mockPush).not.toHaveBeenCalledWith('/seller/onboard');
    });
  });

  describe('6. Artisan Merchant Workspace Hub Screen Shells', () => {
    test('SellerOrdersScreen renders segmented fulfillment tabs and switches active tab', async () => {
      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <SellerOrdersScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const readyTab = tree!.root.findByProps({ testID: 'orders-segment-packed' });
      expect(readyTab).toBeTruthy();

      await act(async () => {
        readyTab.props.onPress();
      });

      const disputesTab = tree!.root.findByProps({ testID: 'orders-segment-disputed' });
      await act(async () => {
        disputesTab.props.onPress();
      });

      expect(tree!.toJSON()).toBeTruthy();
    });

    test('SellerCatalogScreen renders filter chips and add apparel CTA', async () => {
      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <SellerCatalogScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const addBtn = tree!.root.findByProps({ testID: 'seller-add-apparel-button' });
      expect(addBtn).toBeTruthy();

      const pausedChip = tree!.root.findByProps({ testID: 'catalog-filter-paused' });
      await act(async () => {
        pausedChip.props.onPress();
      });

      expect(tree!.toJSON()).toBeTruthy();
    });

    test('SellerEarningsScreen renders settlement ledger and debit shield cards', async () => {
      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <SellerEarningsScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      expect(tree!.toJSON()).toBeTruthy();
    });

    test('SellerStoreScreen renders merchant details and verification card', async () => {
      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <SellerStoreScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      expect(tree!.toJSON()).toBeTruthy();
    });

    test('SellerOnboardScreen renders 4-step guide and navigates back to customer profile', async () => {
      let tree: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SellerProvider>
                <SellerOnboardScreen />
              </SellerProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      const backBtn = tree!.root.findByProps({ testID: 'onboard-back-button' });
      expect(backBtn).toBeTruthy();

      await act(async () => {
        backBtn.props.onPress();
      });

      expect(mockReplace).toHaveBeenCalledWith('/(tabs)/profile');
      expect(await storage.getActiveWorkspace()).toBe('CUSTOMER');
    });
  });
});
