import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { ordersApi, OrderDto, OrderItemDto, OrderStatus, OrderItemStatus } from '@/api/orders';
import { FulfillmentTracker } from '@/components/FulfillmentTracker';
import OrderHistoryScreen from '@/app/orders/index';
import OrderDetailsScreen from '@/app/orders/[id]';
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
    id: 'ord-test-123',
  }),
}));

const mockOrderItems: OrderItemDto[] = [
  {
    id: 'item-1',
    orderId: 'ord-test-123',
    productId: 'prod-1',
    variantId: 'var-1',
    sellerId: 'seller-radhey',
    sellerName: 'Shree Radhey Handlooms',
    productName: 'Handspun Khadi Kurta',
    sku: 'KHADI-M',
    sizeSnapshot: '38',
    colorSnapshot: 'Natural White',
    unitPrice: 1499,
    quantity: 1,
    subtotal: 1499,
    totalAmount: 1499,
    status: OrderItemStatus.PLACED,
    product: {
      id: 'prod-1',
      name: 'Handspun Khadi Kurta',
      images: [{ imageUrl: 'https://example.com/khadi.jpg' }],
    },
    seller: {
      id: 'seller-radhey',
      displayName: 'Shree Radhey Handlooms',
    },
  },
  {
    id: 'item-2',
    orderId: 'ord-test-123',
    productId: 'prod-2',
    variantId: 'var-2',
    sellerId: 'seller-urban',
    sellerName: 'Urban Threads',
    productName: 'Raw Selvedge Denim Jacket',
    sku: 'DENIM-L',
    sizeSnapshot: '40',
    colorSnapshot: 'Indigo',
    unitPrice: 2999,
    quantity: 1,
    subtotal: 2999,
    totalAmount: 2999,
    status: OrderItemStatus.SHIPPED,
    courierName: 'Delhivery Surface',
    trackingNumber: 'DLV987654321',
    product: {
      id: 'prod-2',
      name: 'Raw Selvedge Denim Jacket',
      images: [{ imageUrl: 'https://example.com/denim.jpg' }],
    },
    seller: {
      id: 'seller-urban',
      displayName: 'Urban Threads',
    },
  },
];

const mockOrder: OrderDto = {
  id: 'ord-test-123',
  orderNumber: 'ORD-2026-9999',
  customerId: 'cust-1',
  orderStatus: OrderStatus.PLACED,
  paymentStatus: 'PAID',
  currency: 'INR',
  subtotal: 4498,
  shippingAmount: 0,
  totalAmount: 4498,
  createdAt: '2026-10-18T10:00:00.000Z',
  shippingAddressSnapshot: {
    fullName: 'Rohan Sharma',
    phoneNumber: '9876543210',
    addressLine1: 'Flat 402, Green Glen Heights',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560103',
  },
  orderItems: mockOrderItems,
};

describe('Phase 5: Split Fulfillment Tracking & Order History', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.clearAllMocks();
    await storage.saveOrders([]);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
  });

  describe('1. Orders API Layer', () => {
    test('fetchOrders queries GET /orders and returns list', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: [mockOrder],
        },
      });

      const orders = await ordersApi.fetchOrders();
      expect(apiClient.get).toHaveBeenCalledWith('/orders');
      expect(orders).toHaveLength(1);
      expect(orders[0].orderNumber).toBe('ORD-2026-9999');
    });

    test('fetchOrderById queries GET /orders/:orderId', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: mockOrder,
        },
      });

      const order = await ordersApi.fetchOrderById('ord-test-123');
      expect(apiClient.get).toHaveBeenCalledWith('/orders/ord-test-123');
      expect(order.totalAmount).toBe(4498);
      expect(order.orderItems).toHaveLength(2);
    });

    test('cancelOrder calls POST /orders/:orderId/cancel with reason', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Item cancelled successfully',
        },
      });

      const res = await ordersApi.cancelOrder({
        orderId: 'ord-test-123',
        reason: 'Found better size',
        orderItemIds: ['item-1'],
      });

      expect(apiClient.post).toHaveBeenCalledWith('/orders/ord-test-123/cancel', {
        reason: 'Found better size',
        orderItemIds: ['item-1'],
      });
      expect(res.success).toBe(true);
    });
  });

  describe('2. FulfillmentTracker Component', () => {
    test('renders active tracker steps for PLACED status', () => {
      let tree: any;
      act(() => {
        tree = renderer
          .create(<FulfillmentTracker status={OrderItemStatus.PLACED} />)
          .toJSON();
      });
      expect(tree).toBeDefined();
    });

    test('displays courier and tracking number when status is SHIPPED', () => {
      let component: any;
      act(() => {
        component = renderer.create(
          <FulfillmentTracker
            status={OrderItemStatus.SHIPPED}
            courierName="Delhivery Express"
            trackingNumber="AWB-8888"
          />
        );
      });
      const banner = component.root.findAllByProps({ testID: 'courier-tracking-banner' });
      expect(banner.length).toBeGreaterThan(0);
    });

    test('renders cancelled badge when status is CANCELLED', () => {
      let component: any;
      act(() => {
        component = renderer.create(<FulfillmentTracker status={OrderItemStatus.CANCELLED} />);
      });
      const badge = component.root.findAllByProps({ testID: 'fulfillment-cancelled-badge' });
      expect(badge.length).toBeGreaterThan(0);
    });
  });

  describe('3. Order History & Details Screens', () => {
    test('OrderHistoryScreen renders correctly with query client', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: [mockOrder],
        },
      });

      let component: any;
      await act(async () => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <OrderHistoryScreen />
          </QueryClientProvider>
        );
      });

      expect(component.root.findByProps({ testID: 'order-history-screen' })).toBeDefined();
    });

    test('OrderDetailsScreen displays split seller packages and cancel button for PLACED item', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: mockOrder,
        },
      });

      let component: any;
      await act(async () => {
        component = renderer.create(
          <QueryClientProvider client={queryClient}>
            <OrderDetailsScreen />
          </QueryClientProvider>
        );
      });

      expect(component.root.findByProps({ testID: 'order-details-screen' })).toBeDefined();

      // item-1 is PLACED, so it should have a cancel button
      const cancelButtons = component.root.findAllByProps({ testID: 'cancel-button-item-1' });
      expect(cancelButtons.length).toBeGreaterThan(0);

      // item-2 is SHIPPED, so it must NOT have a cancel button per SRS FR-9, BR-9
      const shippedCancelButtons = component.root.findAllByProps({ testID: 'cancel-button-item-2' });
      expect(shippedCancelButtons.length).toBe(0);
    });
  });
});
