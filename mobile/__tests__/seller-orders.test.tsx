import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { sellerApi } from '@/api/seller';
import {
  OrderItemStatus,
  OrderStatus,
  SellerOrderItemDto,
  SellerProfileDto,
  SellerStatus,
  SellerType,
} from '@/api/types';
import { AuthProvider } from '@/context/AuthContext';
import { SellerProvider } from '@/context/SellerContext';

jest.mock('@/context/SellerContext', () => {
  const actual = jest.requireActual('@/context/SellerContext');
  return {
    ...actual,
    useSeller: () => ({
      sellerProfile: {
        id: 'seller-1',
        userId: 'user-1',
        sellerType: 'BUSINESS',
        displayName: 'Kashi Looms',
        businessName: 'Kashi Looms Pvt Ltd',
        contactEmail: 'kashi@example.com',
        status: 'APPROVED',
      },
      isSeller: true,
      isApprovedSeller: true,
      sellerStatus: 'APPROVED',
      activeWorkspace: 'SELLER',
      isLoading: false,
      switchWorkspace: jest.fn(),
      refreshSellerProfile: jest.fn(),
    }),
  };
});
import {
  FulfillmentActionModal,
  getNextFulfillmentStatus,
} from '@/components/seller/FulfillmentActionModal';
import { SellerCancelModal } from '@/components/seller/SellerCancelModal';
import { DisputeProofModal } from '@/components/seller/DisputeProofModal';
import SellerOrdersScreen from '@/app/seller/orders';

jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiClient: {
      get: jest.fn(),
      post: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
    },
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
  useSegments: () => ['seller'],
}));

const MOCK_SELLER_PROFILE: SellerProfileDto = {
  id: 'seller-1',
  userId: 'user-1',
  sellerType: SellerType.BUSINESS,
  displayName: 'Kashi Looms',
  businessName: 'Kashi Looms Pvt Ltd',
  contactEmail: 'kashi@example.com',
  status: SellerStatus.APPROVED,
};

function makeOrderItem(
  overrides: Partial<SellerOrderItemDto> & Pick<SellerOrderItemDto, 'id' | 'status'>
): SellerOrderItemDto {
  return {
    orderId: 'order-1',
    productId: 'prod-1',
    variantId: 'var-1',
    sellerId: 'seller-1',
    productName: 'Banarasi Silk Kurta',
    sku: 'BSK-M-RED',
    sizeSnapshot: 'M',
    colorSnapshot: 'Crimson',
    unitPrice: 2400,
    quantity: 1,
    subtotal: 2400,
    totalAmount: 2400,
    createdAt: '2026-11-20T10:00:00.000Z',
    order: {
      id: 'order-1',
      orderNumber: 'ORD-2026-1001',
      orderStatus: OrderStatus.PLACED,
      paymentStatus: 'PAID',
      shippingAddressSnapshot: {
        city: 'Varanasi',
        state: 'Uttar Pradesh',
        postalCode: '221001',
      },
      createdAt: '2026-11-20T10:00:00.000Z',
    },
    ...overrides,
  };
}

const MOCK_PLACED_ITEM = makeOrderItem({
  id: 'item-placed',
  orderId: 'order-placed',
  status: OrderItemStatus.PLACED,
  productName: 'Handspun Khadi Tunic',
  order: {
    id: 'order-placed',
    orderNumber: 'ORD-2026-2001',
    orderStatus: OrderStatus.PLACED,
    paymentStatus: 'PAID',
    shippingAddressSnapshot: { city: 'Jaipur', state: 'Rajasthan', postalCode: '302001' },
    createdAt: '2026-11-21T09:00:00.000Z',
  },
});

const MOCK_PACKED_ITEM = makeOrderItem({
  id: 'item-packed',
  orderId: 'order-packed',
  status: OrderItemStatus.PACKED,
  productName: 'Chanderi Woven Dupatta',
  order: {
    id: 'order-packed',
    orderNumber: 'ORD-2026-2002',
    orderStatus: OrderStatus.PLACED,
    paymentStatus: 'PAID',
    createdAt: '2026-11-21T10:00:00.000Z',
  },
});

const MOCK_SHIPPED_ITEM = makeOrderItem({
  id: 'item-shipped',
  orderId: 'order-shipped',
  status: OrderItemStatus.SHIPPED,
  courierName: 'Blue Dart',
  trackingNumber: 'BD77889900',
  productName: 'Indigo Block-Print Shirt',
  order: {
    id: 'order-shipped',
    orderNumber: 'ORD-2026-2003',
    orderStatus: OrderStatus.PARTIALLY_SHIPPED,
    paymentStatus: 'PAID',
    createdAt: '2026-11-20T12:00:00.000Z',
  },
});

const MOCK_DELIVERED_ITEM = makeOrderItem({
  id: 'item-delivered',
  orderId: 'order-delivered',
  status: OrderItemStatus.DELIVERED,
  deliveredAt: '2026-11-25T14:30:00.000Z',
  productName: 'Tussar Silk Stole',
  order: {
    id: 'order-delivered',
    orderNumber: 'ORD-2026-2004',
    orderStatus: OrderStatus.DELIVERED,
    paymentStatus: 'PAID',
    createdAt: '2026-11-18T08:00:00.000Z',
  },
});

const MOCK_DISPUTED_ITEM = makeOrderItem({
  id: 'item-disputed',
  orderId: 'order-disputed',
  status: OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE,
  disputeStatus: 'OPEN',
  courierName: 'Delhivery',
  trackingNumber: 'DLV55443322',
  notReceivedReason: 'Marked delivered, but parcel never arrived',
  notReceivedNotes: 'Checked with building security, no parcel received.',
  notReceivedReportedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  productName: 'Kanjeevaram Border Saree',
  order: {
    id: 'order-disputed',
    orderNumber: 'ORD-2026-2005',
    orderStatus: OrderStatus.UNDER_DISPUTE,
    paymentStatus: 'PAID',
    createdAt: '2026-11-15T11:00:00.000Z',
  },
});

const ALL_MOCK_ITEMS: SellerOrderItemDto[] = [
  MOCK_PLACED_ITEM,
  MOCK_PACKED_ITEM,
  MOCK_SHIPPED_ITEM,
  MOCK_DELIVERED_ITEM,
  MOCK_DISPUTED_ITEM,
];

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

function renderWithProviders(
  ui: React.ReactElement,
  queryClient: QueryClient
): renderer.ReactTestRenderer {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SellerProvider>{ui}</SellerProvider>
        </AuthProvider>
      </QueryClientProvider>
    );
  });
  if (!tree) {
    throw new Error('Failed to render component tree');
  }
  return tree;
}

async function flushPromises(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function unmountTree(tree: renderer.ReactTestRenderer): void {
  act(() => {
    tree.unmount();
  });
}

describe('Phase 8.3: Merchant Split-Order Fulfillment & Dispute Response Desk', () => {
  const mockedGet = jest.mocked(apiClient.get);
  const mockedPatch = jest.mocked(apiClient.patch);
  const mockedPost = jest.mocked(apiClient.post);

  beforeEach(() => {
    jest.clearAllMocks();
    mockedGet.mockImplementation(async (url: string) => {
      if (url === '/sellers/me') {
        return { data: { success: true, data: { seller: MOCK_SELLER_PROFILE } } };
      }
      if (url === '/sellers/me/orders') {
        return {
          data: {
            success: true,
            data: ALL_MOCK_ITEMS,
            meta: { total: ALL_MOCK_ITEMS.length, page: 1, limit: 100, totalPages: 1 },
          },
        };
      }
      return { data: {} };
    });
  });

  describe('sellerApi order methods', () => {
    it('fetches seller orders from GET /sellers/me/orders', async () => {
      const result = await sellerApi.getOrders({ limit: 100 });
      expect(mockedGet).toHaveBeenCalledWith('/sellers/me/orders', {
        params: { limit: 100 },
      });
      expect(result.items).toHaveLength(5);
      expect(result.total).toBe(5);
    });

    it('advances fulfillment status via PATCH /sellers/me/orders/:orderId/items/:orderItemId/status', async () => {
      mockedPatch.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_PACKED_ITEM, status: OrderItemStatus.SHIPPED } },
      });

      const updated = await sellerApi.updateOrderItemStatus('order-packed', 'item-packed', {
        status: OrderItemStatus.SHIPPED,
        courierName: 'Blue Dart',
        trackingCarrier: 'Blue Dart',
        trackingNumber: 'BD123456',
      });

      expect(mockedPatch).toHaveBeenCalledWith(
        '/sellers/me/orders/order-packed/items/item-packed/status',
        {
          status: OrderItemStatus.SHIPPED,
          courierName: 'Blue Dart',
          trackingCarrier: 'Blue Dart',
          trackingNumber: 'BD123456',
        }
      );
      expect(updated.status).toBe(OrderItemStatus.SHIPPED);
    });

    it('submits dispute proof via POST /sellers/me/orders/:orderId/items/:orderItemId/dispute-proof', async () => {
      mockedPost.mockResolvedValueOnce({
        data: {
          success: true,
          data: { ...MOCK_DISPUTED_ITEM, sellerProofNotes: 'Signed by watchman' },
        },
      });

      const updated = await sellerApi.submitDisputeProof('order-disputed', 'item-disputed', {
        proofNotes: 'Signed by watchman',
        courierName: 'Delhivery',
        trackingNumber: 'DLV55443322',
        proofDocumentUrl: 'https://cdn.example.com/pod.jpg',
      });

      expect(mockedPost).toHaveBeenCalledWith(
        '/sellers/me/orders/order-disputed/items/item-disputed/dispute-proof',
        {
          proofNotes: 'Signed by watchman',
          courierName: 'Delhivery',
          trackingNumber: 'DLV55443322',
          proofDocumentUrl: 'https://cdn.example.com/pod.jpg',
        }
      );
      expect(updated.sellerProofNotes).toBe('Signed by watchman');
    });

    it('maps next fulfillment status transitions accurately', () => {
      expect(getNextFulfillmentStatus(OrderItemStatus.PLACED)).toBe(OrderItemStatus.PACKED);
      expect(getNextFulfillmentStatus(OrderItemStatus.PACKED)).toBe(OrderItemStatus.SHIPPED);
      expect(getNextFulfillmentStatus(OrderItemStatus.SHIPPED)).toBe(OrderItemStatus.DELIVERED);
      expect(getNextFulfillmentStatus(OrderItemStatus.DELIVERED)).toBeNull();
      expect(getNextFulfillmentStatus(OrderItemStatus.CANCELLED)).toBeNull();
    });
  });

  describe('SellerOrdersScreen live wiring & tabs', () => {
    it('renders tab counts and switches between fulfillment tabs', async () => {
      const qc = createTestQueryClient();
      const tree = renderWithProviders(<SellerOrdersScreen />, qc);
      await flushPromises();

      // Default tab is NEW -> shows MOCK_PLACED_ITEM
      expect(
        tree.root.findByProps({ testID: 'seller-order-card-item-placed' })
      ).toBeTruthy();

      // Switch to PACKED
      await act(async () => {
        tree.root.findByProps({ testID: 'orders-segment-packed' }).props.onPress();
      });
      expect(
        tree.root.findByProps({ testID: 'seller-order-card-item-packed' })
      ).toBeTruthy();

      // Switch to SHIPPED
      await act(async () => {
        tree.root.findByProps({ testID: 'orders-segment-shipped' }).props.onPress();
      });
      expect(
        tree.root.findByProps({ testID: 'seller-order-card-item-shipped' })
      ).toBeTruthy();

      // Switch to DELIVERED
      await act(async () => {
        tree.root.findByProps({ testID: 'orders-segment-delivered' }).props.onPress();
      });
      expect(
        tree.root.findByProps({ testID: 'seller-order-card-item-delivered' })
      ).toBeTruthy();

      // Switch to DISPUTED
      await act(async () => {
        tree.root.findByProps({ testID: 'orders-segment-disputed' }).props.onPress();
      });
      expect(
        tree.root.findByProps({ testID: 'seller-order-card-item-disputed' })
      ).toBeTruthy();

      unmountTree(tree);
    });
  });

  describe('FulfillmentActionModal', () => {
    it('advances PLACED item to PACKED', async () => {
      mockedPatch.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_PLACED_ITEM, status: OrderItemStatus.PACKED } },
      });
      const onSuccess = jest.fn();
      const onClose = jest.fn();
      const qc = createTestQueryClient();

      const tree = renderWithProviders(
        <FulfillmentActionModal
          visible={true}
          orderItem={MOCK_PLACED_ITEM}
          onClose={onClose}
          onSuccess={onSuccess}
        />,
        qc
      );
      await flushPromises();

      await act(async () => {
        tree.root.findByProps({ testID: 'confirm-fulfillment-action-btn' }).props.onPress();
      });
      await flushPromises();

      expect(mockedPatch).toHaveBeenCalledWith(
        '/sellers/me/orders/order-placed/items/item-placed/status',
        { status: OrderItemStatus.PACKED }
      );
      expect(onClose).toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalled();
      unmountTree(tree);
    });

    it('strictly requires courier and AWB tracking number before advancing PACKED to SHIPPED', async () => {
      mockedPatch.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_PACKED_ITEM, status: OrderItemStatus.SHIPPED } },
      });
      const onSuccess = jest.fn();
      const onClose = jest.fn();
      const qc = createTestQueryClient();

      const tree = renderWithProviders(
        <FulfillmentActionModal
          visible={true}
          orderItem={MOCK_PACKED_ITEM}
          onClose={onClose}
          onSuccess={onSuccess}
        />,
        qc
      );
      await flushPromises();

      // Attempt submit without AWB tracking number
      await act(async () => {
        tree.root.findByProps({ testID: 'confirm-fulfillment-action-btn' }).props.onPress();
      });

      expect(
        tree.root.findByProps({ testID: 'fulfillment-validation-error' })
      ).toBeTruthy();
      expect(mockedPatch).not.toHaveBeenCalled();

      // Select Blue Dart and enter AWB
      await act(async () => {
        tree.root.findByProps({ testID: 'courier-option-blue-dart' }).props.onPress();
        tree.root.findByProps({ testID: 'tracking-number-input' }).props.onChangeText('BD99887766');
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'confirm-fulfillment-action-btn' }).props.onPress();
      });
      await flushPromises();

      expect(mockedPatch).toHaveBeenCalledWith(
        '/sellers/me/orders/order-packed/items/item-packed/status',
        {
          status: OrderItemStatus.SHIPPED,
          courierName: 'Blue Dart',
          trackingCarrier: 'Blue Dart',
          trackingNumber: 'BD99887766',
        }
      );
      expect(onClose).toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalled();
      unmountTree(tree);
    });

    it('advances SHIPPED item to DELIVERED', async () => {
      mockedPatch.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_SHIPPED_ITEM, status: OrderItemStatus.DELIVERED } },
      });
      const onSuccess = jest.fn();
      const onClose = jest.fn();
      const qc = createTestQueryClient();

      const tree = renderWithProviders(
        <FulfillmentActionModal
          visible={true}
          orderItem={MOCK_SHIPPED_ITEM}
          onClose={onClose}
          onSuccess={onSuccess}
        />,
        qc
      );
      await flushPromises();

      await act(async () => {
        tree.root.findByProps({ testID: 'confirm-fulfillment-action-btn' }).props.onPress();
      });
      await flushPromises();

      expect(mockedPatch).toHaveBeenCalledWith(
        '/sellers/me/orders/order-shipped/items/item-shipped/status',
        { status: OrderItemStatus.DELIVERED }
      );
      expect(onSuccess).toHaveBeenCalled();
      unmountTree(tree);
    });
  });

  describe('SellerCancelModal', () => {
    it('cancels pre-shipment item via PATCH .../status with CANCELLED', async () => {
      mockedPatch.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_PLACED_ITEM, status: OrderItemStatus.CANCELLED } },
      });
      const onSuccess = jest.fn();
      const onClose = jest.fn();
      const qc = createTestQueryClient();

      const tree = renderWithProviders(
        <SellerCancelModal
          visible={true}
          orderItem={MOCK_PLACED_ITEM}
          onClose={onClose}
          onSuccess={onSuccess}
        />,
        qc
      );
      await flushPromises();

      expect(
        tree.root.findByProps({ testID: 'cancel-refund-warning' })
      ).toBeTruthy();

      await act(async () => {
        tree.root.findByProps({ testID: 'confirm-seller-cancel-btn' }).props.onPress();
      });
      await flushPromises();

      expect(mockedPatch).toHaveBeenCalledWith(
        '/sellers/me/orders/order-placed/items/item-placed/status',
        { status: OrderItemStatus.CANCELLED }
      );
      expect(onClose).toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalled();
      unmountTree(tree);
    });
  });

  describe('DisputeProofModal', () => {
    it('validates proof notes and submits POD to POST .../dispute-proof', async () => {
      mockedPost.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            ...MOCK_DISPUTED_ITEM,
            sellerProofNotes: 'Handed to patron with OTP 4829',
          },
        },
      });
      const onSuccess = jest.fn();
      const onClose = jest.fn();
      const qc = createTestQueryClient();

      const tree = renderWithProviders(
        <DisputeProofModal
          visible={true}
          orderItem={MOCK_DISPUTED_ITEM}
          onClose={onClose}
          onSuccess={onSuccess}
        />,
        qc
      );
      await flushPromises();

      // Validation check when empty
      await act(async () => {
        tree.root.findByProps({ testID: 'submit-dispute-proof-btn' }).props.onPress();
      });
      expect(
        tree.root.findByProps({ testID: 'dispute-validation-error' })
      ).toBeTruthy();
      expect(mockedPost).not.toHaveBeenCalled();

      // Fill proof notes and POD URL
      await act(async () => {
        tree.root
          .findByProps({ testID: 'dispute-proof-notes-input' })
          .props.onChangeText('Handed to patron with OTP 4829');
        tree.root
          .findByProps({ testID: 'dispute-pod-url-input' })
          .props.onChangeText('https://cdn.example.com/pod-signed.jpg');
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'submit-dispute-proof-btn' }).props.onPress();
      });
      await flushPromises();

      expect(mockedPost).toHaveBeenCalledWith(
        '/sellers/me/orders/order-disputed/items/item-disputed/dispute-proof',
        {
          proofNotes: 'Handed to patron with OTP 4829',
          courierName: 'Delhivery',
          trackingNumber: 'DLV55443322',
          proofDocumentUrl: 'https://cdn.example.com/pod-signed.jpg',
        }
      );
      expect(onClose).toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalled();
      unmountTree(tree);
    });
  });
});
