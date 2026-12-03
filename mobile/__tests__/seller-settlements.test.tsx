import React from 'react';
import renderer, { act, ReactTestInstance } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { sellerApi } from '@/api/seller';
import {
  AdjustmentStatus,
  LedgerDirection,
  OrderItemStatus,
  ReturnRequestStatus,
  SellerAdjustmentsLedgerDto,
  SellerReturnRequestDto,
  SettlementBatchStatus,
  SettlementDto,
  SettlementPayoutMethod,
  SettlementReportDto,
} from '@/api/types';
import { ReturnInspectionModal } from '@/components/seller/ReturnInspectionModal';
import SellerReturnsScreen from '@/app/seller/returns';
import SellerEarningsScreen from '@/app/seller/earnings';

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

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
  useSegments: () => ['seller'],
}));

const mockedGet = apiClient.get as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

async function flushPromises(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function unmountTree(tree: renderer.ReactTestRenderer, qc: QueryClient): void {
  act(() => {
    tree.unmount();
  });
  qc.clear();
}

function collectText(node: ReactTestInstance): string {
  const parts: string[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') {
      parts.push(child);
    } else {
      parts.push(collectText(child));
    }
  }
  return parts.join(' ');
}

const MOCK_RETURN_IN_TRANSIT: SellerReturnRequestDto = {
  id: 'ret-1',
  orderId: 'order-1',
  orderItemId: 'item-1',
  returnQuantity: 1,
  reason: 'Size / Fit Mismatch',
  faultClassification: 'CUSTOMER_FAULT',
  status: ReturnRequestStatus.IN_TRANSIT,
  pickupCarrier: 'Delhivery',
  pickupTrackingNumber: 'DLV-998877',
  createdAt: '2026-11-28T10:00:00.000Z',
  orderItem: {
    id: 'item-1',
    orderId: 'order-1',
    productId: 'prod-1',
    variantId: 'var-1',
    sellerId: 'seller-1',
    productName: 'Banarasi Silk Kurta',
    sku: 'BSK-M-RED',
    unitPrice: 2400,
    quantity: 1,
    subtotal: 2400,
    totalAmount: 2400,
    status: OrderItemStatus.DELIVERED,
    createdAt: '2026-11-20T10:00:00.000Z',
  },
  customer: {
    id: 'cust-1',
    firstName: 'Aarav',
    lastName: 'Sharma',
  },
};

const MOCK_RETURN_RECEIVED: SellerReturnRequestDto = {
  ...MOCK_RETURN_IN_TRANSIT,
  id: 'ret-2',
  status: ReturnRequestStatus.RECEIVED,
  reason: 'Defective Stitching',
  faultClassification: 'SELLER_FAULT',
  customerComments: 'Loose hem on sleeve',
  receivedAt: '2026-11-29T12:00:00.000Z',
};

const MOCK_SETTLEMENT: SettlementDto = {
  id: 'set-1',
  settlementNumber: 'STL-2026-W48',
  sellerId: 'seller-1',
  periodFrom: '2026-11-18T00:00:00.000Z',
  periodTo: '2026-11-25T23:59:59.000Z',
  grossAmount: 15000,
  commissionAmount: 1500,
  refundDeductions: 1200,
  adjustmentAmount: 300,
  netSettlementAmount: 12000,
  currency: 'INR',
  status: SettlementBatchStatus.SETTLED,
  payoutMethod: SettlementPayoutMethod.BANK_TRANSFER,
  payoutReference: 'UTR20261126009812',
  processedAt: '2026-11-26T09:00:00.000Z',
  createdAt: '2026-11-26T08:00:00.000Z',
};

const MOCK_ADJUSTMENTS_LEDGER: SellerAdjustmentsLedgerDto = {
  currentDebitBalance: 450,
  adjustments: [
    {
      id: 'adj-1',
      sellerId: 'seller-1',
      type: 'SELLER_FAULT_RETURN_SHIPPING_DEBIT',
      amount: 450,
      direction: LedgerDirection.DEBIT,
      status: AdjustmentStatus.PENDING,
      reason: 'Reverse pickup charge for defective kurta return',
      isWrittenOff: false,
      createdAt: '2026-11-29T14:00:00.000Z',
    },
  ],
};

const MOCK_SETTLEMENT_REPORT: SettlementReportDto = {
  settlementNumber: 'STL-2026-W48',
  sellerName: 'Kashi Looms',
  periodFrom: '2026-11-18T00:00:00.000Z',
  periodTo: '2026-11-25T23:59:59.000Z',
  status: SettlementBatchStatus.SETTLED,
  payoutMethod: SettlementPayoutMethod.BANK_TRANSFER,
  payoutReference: 'UTR20261126009812',
  summary: {
    grossAmount: 15000,
    commissionAmount: 1500,
    refundDeductions: 1200,
    adjustmentAmount: 300,
    netSettlementAmount: 12000,
    currency: 'INR',
  },
  items: [
    {
      settlementNumber: 'STL-2026-W48',
      orderNumber: 'ORD-2026-1001',
      productName: 'Banarasi Silk Kurta',
      sku: 'BSK-M-RED',
      unitPrice: 2400,
      quantity: 2,
      grossAmount: 4800,
      commissionRate: 10,
      commissionAmount: 480,
      netAmount: 4320,
    },
  ],
};

describe('Phase 8.4: Seller Returns Inspection & Weekly Settlement Ledger', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('sellerApi endpoints', () => {
    it('fetches seller returns from GET /sellers/me/returns', async () => {
      mockedGet.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            items: [MOCK_RETURN_IN_TRANSIT],
            pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
          },
        },
      });

      const result = await sellerApi.getReturns({ page: 1, limit: 20 });
      expect(mockedGet).toHaveBeenCalledWith('/sellers/me/returns', {
        params: { page: 1, limit: 20 },
      });
      expect(result.items).toHaveLength(1);
      expect(result.items[0].id).toBe('ret-1');
    });

    it('calls received, verify, and reject-inspection endpoints', async () => {
      mockedPost.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_RETURN_IN_TRANSIT, status: ReturnRequestStatus.RECEIVED } },
      });
      const received = await sellerApi.confirmReturnReceipt('ret-1');
      expect(mockedPost).toHaveBeenCalledWith('/sellers/me/returns/ret-1/received');
      expect(received.status).toBe(ReturnRequestStatus.RECEIVED);

      mockedPost.mockResolvedValueOnce({
        data: { success: true, data: { ...MOCK_RETURN_RECEIVED, status: ReturnRequestStatus.VERIFIED } },
      });
      const verified = await sellerApi.verifyReturn('ret-2', { comments: 'Tags intact' });
      expect(mockedPost).toHaveBeenCalledWith('/sellers/me/returns/ret-2/verify', {
        comments: 'Tags intact',
      });
      expect(verified.status).toBe(ReturnRequestStatus.VERIFIED);

      mockedPost.mockResolvedValueOnce({
        data: {
          success: true,
          data: { ...MOCK_RETURN_RECEIVED, status: ReturnRequestStatus.REJECTED_ON_INSPECTION },
        },
      });
      const rejected = await sellerApi.rejectReturnInspection('ret-2', {
        reason: 'Washed garment with missing tags',
        photoUrls: ['https://cdn.example.com/defect.jpg'],
      });
      expect(mockedPost).toHaveBeenCalledWith('/sellers/me/returns/ret-2/reject-inspection', {
        reason: 'Washed garment with missing tags',
        photoUrls: ['https://cdn.example.com/defect.jpg'],
      });
      expect(rejected.status).toBe(ReturnRequestStatus.REJECTED_ON_INSPECTION);
    });

    it('fetches settlements, itemized report, and adjustments ledger', async () => {
      mockedGet.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            items: [MOCK_SETTLEMENT],
            pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
          },
        },
      });
      const settlements = await sellerApi.getSettlements({ limit: 20 });
      expect(mockedGet).toHaveBeenCalledWith('/sellers/me/settlements', { params: { limit: 20 } });
      expect(settlements.items[0].payoutReference).toBe('UTR20261126009812');

      mockedGet.mockResolvedValueOnce({
        data: { success: true, data: MOCK_SETTLEMENT_REPORT },
      });
      const report = await sellerApi.getSettlementReport('set-1');
      expect(mockedGet).toHaveBeenCalledWith('/sellers/me/settlements/set-1/report');
      expect(report.items[0].orderNumber).toBe('ORD-2026-1001');

      mockedGet.mockResolvedValueOnce({
        data: { success: true, data: MOCK_ADJUSTMENTS_LEDGER },
      });
      const ledger = await sellerApi.getAdjustments();
      expect(mockedGet).toHaveBeenCalledWith('/sellers/me/adjustments');
      expect(ledger.currentDebitBalance).toBe(450);
    });
  });

  describe('SellerReturnsScreen & ReturnInspectionModal', () => {
    it('renders return cards and confirms parcel receipt on IN_TRANSIT return', async () => {
      mockedGet.mockResolvedValue({
        data: {
          success: true,
          data: {
            items: [MOCK_RETURN_IN_TRANSIT, MOCK_RETURN_RECEIVED],
            pagination: { total: 2, page: 1, limit: 50, totalPages: 1 },
          },
        },
      });
      mockedPost.mockResolvedValueOnce({
        data: {
          success: true,
          data: { ...MOCK_RETURN_IN_TRANSIT, status: ReturnRequestStatus.RECEIVED },
        },
      });

      const qc = createTestQueryClient();
      let tree!: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={qc}>
            <SellerReturnsScreen />
          </QueryClientProvider>
        );
      });

      await flushPromises();

      const root = tree.root;
      const card1 = root.findByProps({ testID: 'return-card-ret-1' });
      expect(collectText(card1)).toContain('Delhivery');
      expect(collectText(card1)).toContain('DLV-998877');

      const receiveBtn = root.findByProps({ testID: 'mark-received-button-ret-1' });
      await act(async () => {
        receiveBtn.props.onPress();
      });
      await flushPromises();

      expect(mockedPost).toHaveBeenCalledWith('/sellers/me/returns/ret-1/received');
      unmountTree(tree, qc);
    });

    it('requires all 3 checklist checks to verify, and allows rejection with mandatory reason', async () => {
      const qc = createTestQueryClient();
      const onClose = jest.fn();
      const onSuccess = jest.fn();
      let tree!: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={qc}>
            <ReturnInspectionModal
              visible={true}
              returnRequest={MOCK_RETURN_RECEIVED}
              onClose={onClose}
              onSuccess={onSuccess}
            />
          </QueryClientProvider>
        );
      });

      const root = tree.root;

      // Attempt verify before checking boxes -> validation error
      const verifyBtn = root.findByProps({ testID: 'verify-return-button' });
      await act(async () => {
        verifyBtn.props.onPress();
      });
      const errNode = root.findByProps({ testID: 'inspection-validation-error' });
      expect(collectText(errNode)).toContain('confirm all 3 physical inspection checks');
      expect(mockedPost).not.toHaveBeenCalled();

      // Check all 3 boxes and verify
      await act(async () => {
        root.findByProps({ testID: 'checklist-unwashed' }).props.onPress();
        root.findByProps({ testID: 'checklist-tags' }).props.onPress();
        root.findByProps({ testID: 'checklist-no-damage' }).props.onPress();
      });

      mockedPost.mockResolvedValueOnce({
        data: {
          success: true,
          data: { ...MOCK_RETURN_RECEIVED, status: ReturnRequestStatus.VERIFIED },
        },
      });

      await act(async () => {
        root.findByProps({ testID: 'verify-return-button' }).props.onPress();
      });

      expect(mockedPost).toHaveBeenCalledWith('/sellers/me/returns/ret-2/verify', {});
      expect(onClose).toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalled();

      // Now test rejection flow
      jest.clearAllMocks();
      await act(async () => {
        tree.update(
          <QueryClientProvider client={qc}>
            <ReturnInspectionModal
              visible={true}
              returnRequest={MOCK_RETURN_RECEIVED}
              onClose={onClose}
              onSuccess={onSuccess}
            />
          </QueryClientProvider>
        );
      });

      await act(async () => {
        root.findByProps({ testID: 'toggle-reject-inspection-button' }).props.onPress();
      });

      // Empty reason -> validation error
      await act(async () => {
        root.findByProps({ testID: 'confirm-reject-inspection-button' }).props.onPress();
      });
      expect(
        collectText(root.findByProps({ testID: 'inspection-validation-error' }))
      ).toContain('detailed explanation is required');

      mockedPost.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            ...MOCK_RETURN_RECEIVED,
            status: ReturnRequestStatus.REJECTED_ON_INSPECTION,
          },
        },
      });

      await act(async () => {
        root.findByProps({ testID: 'reject-reason-input' }).props.onChangeText('Tag removed');
        root
          .findByProps({ testID: 'reject-photo-url-input' })
          .props.onChangeText('https://cdn.example.com/tag-cut.jpg');
      });

      await act(async () => {
        root.findByProps({ testID: 'confirm-reject-inspection-button' }).props.onPress();
      });

      expect(mockedPost).toHaveBeenCalledWith('/sellers/me/returns/ret-2/reject-inspection', {
        reason: 'Tag removed',
        photoUrls: ['https://cdn.example.com/tag-cut.jpg'],
      });
      unmountTree(tree, qc);
    });
  });

  describe('SellerEarningsScreen', () => {
    it('displays live settlement ledger, UTR reference, carried-forward debit, and itemized report', async () => {
      mockedGet.mockImplementation(async (url: string) => {
        if (url === '/sellers/me/settlements') {
          return {
            data: {
              success: true,
              data: {
                items: [MOCK_SETTLEMENT],
                pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
              },
            },
          };
        }
        if (url === '/sellers/me/adjustments') {
          return {
            data: { success: true, data: MOCK_ADJUSTMENTS_LEDGER },
          };
        }
        if (url === '/sellers/me/settlements/set-1/report') {
          return {
            data: { success: true, data: MOCK_SETTLEMENT_REPORT },
          };
        }
        return { data: {} };
      });

      const qc = createTestQueryClient();
      let tree!: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={qc}>
            <SellerEarningsScreen />
          </QueryClientProvider>
        );
      });

      await flushPromises();

      const root = tree.root;
      expect(collectText(root.findByProps({ testID: 'earnings-net-payable' }))).toContain('12,000.00');
      expect(collectText(root.findByProps({ testID: 'debit-balance-amount' }))).toContain('450.00');
      expect(collectText(root.findByProps({ testID: 'utr-reference-set-1' }))).toContain(
        'UTR20261126009812'
      );

      // Open itemized breakdown modal
      await act(async () => {
        root.findByProps({ testID: 'view-report-button-set-1' }).props.onPress();
      });

      await flushPromises();

      expect(mockedGet).toHaveBeenCalledWith('/sellers/me/settlements/set-1/report');
      const lineItem = root.findByProps({ testID: 'report-line-item-0' });
      expect(collectText(lineItem)).toContain('Banarasi Silk Kurta');
      expect(collectText(lineItem)).toContain('ORD-2026-1001');
      unmountTree(tree, qc);
    });
  });
});
