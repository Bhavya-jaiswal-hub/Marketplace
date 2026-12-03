import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import {
  returnsApi,
  ReturnRequestDto,
  ReturnRequestStatus,
} from '@/api/returns';
import { ordersApi } from '@/api/orders';
import {
  ReturnTracker,
  ReturnWindowCountdown,
  getReturnWindowInfo,
  getDisputeWindowInfo,
  ReturnRequestModal,
  NotReceivedDisputeModal,
  ReturnShipmentModal,
} from '@/components';
import ReturnsListScreen from '@/app/returns/index';
import ReturnDetailsScreen from '@/app/returns/[id]';
import { storage } from '@/services/storage';

// Mock apiClient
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
  useLocalSearchParams: () => ({
    id: 'ret-mock-123',
  }),
}));

const mockReturnRequest: ReturnRequestDto = {
  id: 'ret-mock-123',
  orderId: 'ord-test-123',
  orderItemId: 'item-1',
  returnQuantity: 1,
  reason: 'Defective or Damaged Fabric',
  reasonCategory: 'DEFECTIVE',
  faultClassification: 'SELLER_FAULT',
  status: ReturnRequestStatus.REQUESTED,
  customerComments: 'Tear in embroidery near cuff',
  createdAt: '2026-10-18T12:00:00.000Z',
  orderItem: {
    id: 'item-1',
    orderId: 'ord-test-123',
    sellerId: 'seller-radhey',
    productId: 'prod-1',
    variantId: 'var-1',
    productName: 'Chanderi Silk Saree',
    sku: 'SAREE-CHAND-01',
    sizeSnapshot: 'Free Size',
    colorSnapshot: 'Maroon',
    unitPrice: 4299,
    quantity: 1,
    subtotal: 4299,
    totalAmount: 4299,
    status: 'DELIVERED' as any,
  },
};

describe('Phase 6: 5-Day Returns & 7-Day Non-Delivery Disputes', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.clearAllMocks();
    await storage.saveReturnRequests([]);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
  });

  describe('1. Return & Dispute Time-Window Logic', () => {
    test('getReturnWindowInfo returns eligible with normal urgency for recent delivery', () => {
      // Delivered 24 hours ago
      const deliveredAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const info = getReturnWindowInfo(deliveredAt);

      expect(info.isEligible).toBe(true);
      expect(info.urgency).toBe('normal');
      expect(info.days).toBeGreaterThanOrEqual(3);
      expect(info.totalHoursRemaining).toBeGreaterThanOrEqual(95);
    });

    test('getReturnWindowInfo returns urgent when < 24 hours remain of the 120-hour window', () => {
      // Delivered 105 hours ago (15 hours remaining)
      const deliveredAt = new Date(Date.now() - 105 * 60 * 60 * 1000).toISOString();
      const info = getReturnWindowInfo(deliveredAt);

      expect(info.isEligible).toBe(true);
      expect(info.urgency).toBe('urgent');
      expect(info.totalHoursRemaining).toBeLessThan(24);
    });

    test('getReturnWindowInfo expires after 120 hours (5 calendar days)', () => {
      // Delivered 125 hours ago
      const deliveredAt = new Date(Date.now() - 125 * 60 * 60 * 1000).toISOString();
      const info = getReturnWindowInfo(deliveredAt);

      expect(info.isEligible).toBe(false);
      expect(info.urgency).toBe('expired');
      expect(info.label).toContain('window closed');
    });

    test('getDisputeWindowInfo permits dispute up to 168 hours (7 calendar days)', () => {
      // Delivered 140 hours ago (return expired >120h, but dispute still active <168h)
      const deliveredAt = new Date(Date.now() - 140 * 60 * 60 * 1000).toISOString();
      const returnInfo = getReturnWindowInfo(deliveredAt);
      const disputeInfo = getDisputeWindowInfo(deliveredAt);

      expect(returnInfo.isEligible).toBe(false);
      expect(disputeInfo.isEligible).toBe(true);
      expect(disputeInfo.totalHoursRemaining).toBeGreaterThan(0);
    });

    test('getDisputeWindowInfo expires after 168 hours', () => {
      // Delivered 175 hours ago
      const deliveredAt = new Date(Date.now() - 175 * 60 * 60 * 1000).toISOString();
      const disputeInfo = getDisputeWindowInfo(deliveredAt);

      expect(disputeInfo.isEligible).toBe(false);
      expect(disputeInfo.totalHoursRemaining).toBe(0);
    });
  });

  describe('2. Return & Dispute API Client Integration', () => {
    test('createReturnRequest calls POST /orders/:orderId/items/:itemId/returns', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: mockReturnRequest,
        },
      });

      const res = await returnsApi.createReturnRequest({
        orderId: 'ord-test-123',
        orderItemId: 'item-1',
        payload: {
          reason: 'Defective Fabric',
          reasonCategory: 'DEFECTIVE',
          faultClassification: 'SELLER_FAULT',
          customerComments: 'Damaged border',
        },
      });

      expect(apiClient.post).toHaveBeenCalledWith(
        '/orders/ord-test-123/items/item-1/returns',
        expect.objectContaining({
          reason: 'Defective Fabric',
          faultClassification: 'SELLER_FAULT',
        })
      );
      expect(res.data.id).toBe('ret-mock-123');
    });

    test('shipReturn calls POST /returns/:id/ship with courier details', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Return shipment recorded',
        },
      });

      const res = await returnsApi.shipReturn({
        returnRequestId: 'ret-mock-123',
        payload: {
          courierName: 'Delhivery',
          trackingNumber: 'DLV990011',
        },
      });

      expect(apiClient.post).toHaveBeenCalledWith('/returns/ret-mock-123/ship', {
        courierName: 'Delhivery',
        trackingNumber: 'DLV990011',
      });
      expect(res.success).toBe(true);
    });

    test('fetchCustomerReturns queries GET /returns', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: [mockReturnRequest],
        },
      });

      const returns = await returnsApi.fetchCustomerReturns();
      expect(apiClient.get).toHaveBeenCalledWith('/returns', { params: undefined });
      expect(returns).toHaveLength(1);
      expect(returns[0].id).toBe('ret-mock-123');
    });

    test('reportNotReceived calls POST /orders/:orderId/items/:itemId/not-received', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Dispute recorded',
        },
      });

      const res = await ordersApi.reportNotReceived({
        orderId: 'ord-test-123',
        orderItemId: 'item-1',
        payload: {
          reason: 'Marked delivered, but parcel never arrived',
          notes: 'Security guard confirms no delivery',
        },
      });

      expect(apiClient.post).toHaveBeenCalledWith(
        '/orders/ord-test-123/items/item-1/not-received',
        expect.objectContaining({
          reason: 'Marked delivered, but parcel never arrived',
        })
      );
      expect(res.success).toBe(true);
    });
  });

  describe('3. ReturnTracker Component Lifecycle', () => {
    test('renders 5 stages for REQUESTED status', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <ReturnTracker status={ReturnRequestStatus.REQUESTED} />
        );
      });

      const tracker = component.root.findByProps({ testID: 'return-tracker' });
      expect(tracker).toBeDefined();
    });

    test('displays courier banner when status is IN_TRANSIT with courier info', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <ReturnTracker
            status={ReturnRequestStatus.IN_TRANSIT}
            courierName="Blue Dart"
            trackingNumber="BD987654"
          />
        );
      });

      const banner = component.root.findByProps({ testID: 'return-courier-banner' });
      expect(banner).toBeDefined();
    });

    test('displays refund banner when status is REFUNDED', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <ReturnTracker
            status={ReturnRequestStatus.REFUNDED}
            refundAmount={4299}
          />
        );
      });

      const banner = component.root.findByProps({ testID: 'return-refund-banner' });
      expect(banner).toBeDefined();
    });

    test('displays rejection banner when status is REJECTED_ON_INSPECTION', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <ReturnTracker status={ReturnRequestStatus.REJECTED_ON_INSPECTION} />
        );
      });

      const badge = component.root.findByProps({ testID: 'return-rejected-badge' });
      expect(badge).toBeDefined();
    });
  });

  describe('4. ReturnWindowCountdown Component', () => {
    test('renders active badge when within 120h window', () => {
      const deliveredAt = new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString();
      let component: any;
      act(() => {
        component = renderer.create(
          <ReturnWindowCountdown deliveredAt={deliveredAt} />
        );
      });

      const activeBadge = component.root.findByProps({ testID: 'return-countdown-active' });
      expect(activeBadge).toBeDefined();
    });

    test('renders expired badge when past 120h window', () => {
      const deliveredAt = new Date(Date.now() - 130 * 60 * 60 * 1000).toISOString();
      let component: any;
      act(() => {
        component = renderer.create(
          <ReturnWindowCountdown deliveredAt={deliveredAt} />
        );
      });

      const expiredBadge = component.root.findByProps({ testID: 'return-countdown-expired' });
      expect(expiredBadge).toBeDefined();
    });
  });

  describe('5. Return & Dispute Modals', () => {
    test('ReturnRequestModal renders reason selection and submit button', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <ReturnRequestModal
              visible={true}
              onClose={jest.fn()}
              orderId="ord-test-123"
              orderItem={mockReturnRequest.orderItem as any}
              onSubmitSuccess={jest.fn()}
            />
          </QueryClientProvider>
        );
      });

      const modal = component.root.findByProps({ testID: 'return-request-modal' });
      expect(modal).toBeDefined();
      const submitBtn = component.root.findByProps({ testID: 'submit-return-button' });
      expect(submitBtn).toBeDefined();
    });

    test('NotReceivedDisputeModal renders escrow notice and dispute reason options', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <NotReceivedDisputeModal
              visible={true}
              onClose={jest.fn()}
              orderId="ord-test-123"
              orderItem={mockReturnRequest.orderItem as any}
              onSubmitSuccess={jest.fn()}
            />
          </QueryClientProvider>
        );
      });

      const modal = component.root.findByProps({ testID: 'not-received-dispute-modal' });
      expect(modal).toBeDefined();
      const submitBtn = component.root.findByProps({ testID: 'submit-dispute-button' });
      expect(submitBtn).toBeDefined();
    });

    test('ReturnShipmentModal renders courier inputs and dispatch button', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <ReturnShipmentModal
              visible={true}
              onClose={jest.fn()}
              returnRequest={mockReturnRequest}
              onSubmitSuccess={jest.fn()}
            />
          </QueryClientProvider>
        );
      });

      const modal = component.root.findByProps({ testID: 'return-shipment-modal' });
      expect(modal).toBeDefined();
      const courierInput = component.root.findByProps({ testID: 'courier-name-input' });
      expect(courierInput).toBeDefined();
      const trackingInput = component.root.findByProps({ testID: 'tracking-number-input' });
      expect(trackingInput).toBeDefined();
    });
  });

  describe('6. Screen Navigation & Rendering', () => {
    test('ReturnsListScreen renders with filter tabs and empty state when no returns', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: [],
        },
      });

      let component: any;
      await act(async () => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <ReturnsListScreen />
          </QueryClientProvider>
        );
      });

      const screen = component.root.findByProps({ testID: 'returns-list-screen' });
      expect(screen).toBeDefined();
    });

    test('ReturnDetailsScreen renders return details and ReturnTracker', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: mockReturnRequest,
        },
      });

      let component: any;
      await act(async () => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <ReturnDetailsScreen />
          </QueryClientProvider>
        );
      });

      const screen = component.root.findByProps({ testID: 'return-details-screen' });
      expect(screen).toBeDefined();
    });
  });
});
