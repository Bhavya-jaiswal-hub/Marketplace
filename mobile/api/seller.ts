import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from './client';
import {
  SellerProfileDto,
  ApiResponse,
  CreateSellerProfileDto,
  CreateSellerAddressDto,
  SubmitDocumentDto,
  UpdateSellerPayoutDto,
  SellerCategoryItemDto,
  SellerAddressDto,
  SellerKycDraft,
  ProductDto,
  ProductStatus,
  CreateProductPayload,
  UpdateProductPayload,
  DuplicateProductPayload,
  AdjustVariantStockPayload,
  SellerOrderItemDto,
  SellerOrdersQueryParams,
  SellerOrdersResponseDto,
  UpdateFulfillmentStatusPayload,
  SubmitDisputeProofPayload,
  SellerReturnRequestDto,
  SellerReturnsQueryParams,
  SellerReturnsResponseDto,
  SellerVerifyReturnPayload,
  SellerRejectInspectionPayload,
  SettlementDto,
  SellerSettlementsQueryParams,
  SellerSettlementsResponseDto,
  SettlementReportDto,
  SellerAdjustmentsLedgerDto,
} from './types';

type OrderItemEnvelope = ApiResponse<SellerOrderItemDto> | SellerOrderItemDto;
type SellerOrdersEnvelope =
  | ApiResponse<SellerOrderItemDto[]>
  | {
      items?: SellerOrderItemDto[];
      data?: SellerOrderItemDto[];
      meta?: { total?: number; page?: number; limit?: number; totalPages?: number };
    };

function unwrapOrderItemResponse(payload: OrderItemEnvelope): SellerOrderItemDto {
  if ('data' in payload && payload.data && typeof payload.data === 'object' && 'id' in payload.data) {
    return payload.data;
  }
  if ('id' in payload) {
    return payload;
  }
  throw new Error('Unexpected order item response shape');
}

function unwrapSellerOrdersResponse(
  payload: SellerOrdersEnvelope,
  fallbackPage: number,
  fallbackLimit: number
): SellerOrdersResponseDto {
  let items: SellerOrderItemDto[] = [];
  if ('data' in payload && Array.isArray(payload.data)) {
    items = payload.data;
  } else if ('items' in payload && Array.isArray(payload.items)) {
    items = payload.items;
  }
  const meta = 'meta' in payload ? payload.meta : undefined;
  const total = typeof meta?.total === 'number' ? meta.total : items.length;
  const page = typeof meta?.page === 'number' ? meta.page : fallbackPage;
  const limit = typeof meta?.limit === 'number' ? meta.limit : fallbackLimit;
  const totalPages =
    typeof meta?.totalPages === 'number'
      ? meta.totalPages
      : Math.max(1, Math.ceil(total / Math.max(1, limit)));

  return { items, total, page, limit, totalPages };
}

interface PaginationEnvelope {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

type PaginatedDataPayload<T> = {
  items?: T[];
  pagination?: PaginationEnvelope;
  meta?: PaginationEnvelope;
};

type PaginatedEnvelope<T> =
  | ApiResponse<PaginatedDataPayload<T> | T[]>
  | PaginatedDataPayload<T>;

function unwrapPaginatedResponse<T>(
  payload: PaginatedEnvelope<T>,
  fallbackPage: number,
  fallbackLimit: number
): { items: T[]; total: number; page: number; limit: number; totalPages: number } {
  let items: T[] = [];
  let pagination: PaginationEnvelope | undefined;

  if ('data' in payload && payload.data !== undefined) {
    if (Array.isArray(payload.data)) {
      items = payload.data;
    } else if (typeof payload.data === 'object' && payload.data !== null) {
      if (Array.isArray(payload.data.items)) {
        items = payload.data.items;
      }
      pagination = payload.data.pagination ?? payload.data.meta;
    }
  } else if ('items' in payload && Array.isArray(payload.items)) {
    items = payload.items;
    pagination = payload.pagination ?? payload.meta;
  }

  const total = typeof pagination?.total === 'number' ? pagination.total : items.length;
  const page = typeof pagination?.page === 'number' ? pagination.page : fallbackPage;
  const limit = typeof pagination?.limit === 'number' ? pagination.limit : fallbackLimit;
  const totalPages =
    typeof pagination?.totalPages === 'number'
      ? pagination.totalPages
      : Math.max(1, Math.ceil(total / Math.max(1, limit)));

  return { items, total, page, limit, totalPages };
}

type ReturnRequestEnvelope = ApiResponse<SellerReturnRequestDto> | SellerReturnRequestDto;

function unwrapReturnRequestResponse(payload: ReturnRequestEnvelope): SellerReturnRequestDto {
  if ('data' in payload && payload.data && typeof payload.data === 'object' && 'id' in payload.data) {
    return payload.data;
  }
  if ('id' in payload) {
    return payload;
  }
  throw new Error('Unexpected return request response shape');
}

type SettlementReportEnvelope = ApiResponse<SettlementReportDto> | SettlementReportDto;

function unwrapSettlementReportResponse(payload: SettlementReportEnvelope): SettlementReportDto {
  if (
    'data' in payload &&
    payload.data &&
    typeof payload.data === 'object' &&
    'settlementNumber' in payload.data
  ) {
    return payload.data;
  }
  if ('settlementNumber' in payload) {
    return payload;
  }
  throw new Error('Unexpected settlement report response shape');
}

type SellerAdjustmentsEnvelope =
  | ApiResponse<SellerAdjustmentsLedgerDto>
  | SellerAdjustmentsLedgerDto;

function unwrapSellerAdjustmentsResponse(
  payload: SellerAdjustmentsEnvelope
): SellerAdjustmentsLedgerDto {
  if (
    'data' in payload &&
    payload.data &&
    typeof payload.data === 'object' &&
    'currentDebitBalance' in payload.data
  ) {
    return {
      currentDebitBalance: Number(payload.data.currentDebitBalance) || 0,
      adjustments: Array.isArray(payload.data.adjustments) ? payload.data.adjustments : [],
    };
  }
  if ('currentDebitBalance' in payload) {
    return {
      currentDebitBalance: Number(payload.currentDebitBalance) || 0,
      adjustments: Array.isArray(payload.adjustments) ? payload.adjustments : [],
    };
  }
  return { currentDebitBalance: 0, adjustments: [] };
}

export const sellerApi = {
  /**
   * Fetch currently authenticated user's seller profile.
   * Gracefully returns null if user is not yet an onboarded seller (404/403).
   */
  async getProfile(): Promise<SellerProfileDto | null> {
    try {
      const response = await apiClient.get<ApiResponse<{ seller: SellerProfileDto }> | { seller: SellerProfileDto }>('/sellers/me');
      if ('data' in response.data && response.data.data?.seller) {
        return response.data.data.seller;
      }
      if ('seller' in response.data && (response.data as any).seller) {
        return (response.data as any).seller;
      }
      return null;
    } catch (error: any) {
      // 404 means the user has not onboarded as a seller yet
      // 403 means user does not have seller permissions
      if (error?.response?.status === 404 || error?.response?.status === 403) {
        return null;
      }
      throw error;
    }
  },

  /**
   * Create initial seller profile.
   */
  async createProfile(dto: CreateSellerProfileDto): Promise<SellerProfileDto> {
    const response = await apiClient.post<ApiResponse<{ seller: SellerProfileDto }> | { seller: SellerProfileDto }>(
      '/sellers',
      dto
    );
    if ('data' in response.data && response.data.data?.seller) {
      return response.data.data.seller;
    }
    if ('seller' in response.data && (response.data as any).seller) {
      return (response.data as any).seller;
    }
    return response.data as any;
  },

  /**
   * Add workshop / doorstep pickup address for seller.
   */
  async addAddress(dto: CreateSellerAddressDto): Promise<SellerAddressDto> {
    const response = await apiClient.post<ApiResponse<{ address: SellerAddressDto }> | { address: SellerAddressDto }>(
      '/sellers/me/addresses',
      dto
    );
    if ('data' in response.data && response.data.data?.address) {
      return response.data.data.address;
    }
    if ('address' in response.data && (response.data as any).address) {
      return (response.data as any).address;
    }
    return response.data as any;
  },

  /**
   * Submit KYC verification document.
   */
  async submitDocument(dto: SubmitDocumentDto): Promise<any> {
    const response = await apiClient.post('/sellers/me/documents', dto);
    return response.data;
  },

  /**
   * Request resubmission for rejected KYC verification.
   */
  async resubmitVerification(): Promise<any> {
    const response = await apiClient.post('/sellers/me/verification/resubmit');
    return response.data;
  },

  /**
   * Update seller profile details (business description, contact, payout info).
   */
  async updateProfile(payload: Partial<SellerProfileDto> | UpdateSellerPayoutDto): Promise<SellerProfileDto> {
    const response = await apiClient.patch('/sellers/me', payload);
    if ('data' in response.data && response.data.data?.seller) {
      return response.data.data.seller;
    }
    if ('seller' in response.data && (response.data as any).seller) {
      return (response.data as any).seller;
    }
    return response.data as any;
  },

  /**
   * Fetch all clothing categories with this merchant's authorization status.
   */
  async getAvailableCategories(): Promise<SellerCategoryItemDto[]> {
    try {
      const response = await apiClient.get<ApiResponse<{ categories: SellerCategoryItemDto[] }> | { categories: SellerCategoryItemDto[] }>(
        '/sellers/me/categories/available'
      );
      if ('data' in response.data && response.data.data?.categories) {
        return response.data.data.categories;
      }
      if ('categories' in response.data && Array.isArray((response.data as any).categories)) {
        return (response.data as any).categories;
      }
      return [];
    } catch {
      return [];
    }
  },

  /**
   * Batch request permissions for selected categories.
   */
  async requestCategories(categoryIds: string[]): Promise<any> {
    const response = await apiClient.post('/sellers/me/category-requests', {
      categoryIds,
    });
    return response.data;
  },

  /**
   * Complete compound KYC onboarding submission.
   */
  async submitKycComplete(draft: SellerKycDraft): Promise<SellerProfileDto> {
    // 1. Check if profile already exists (e.g. resubmission or partial draft)
    let profile = await sellerApi.getProfile();

    if (!profile) {
      // Create new profile
      profile = await sellerApi.createProfile({
        sellerType: draft.businessType,
        displayName: draft.displayName.trim(),
        businessName: draft.businessName?.trim() || undefined,
        businessDescription: draft.businessDescription?.trim() || undefined,
        contactEmail: draft.contactEmail.trim(),
        contactMobile: draft.contactMobile?.trim() || undefined,
      });
    } else {
      // Update existing
      profile = await sellerApi.updateProfile({
        displayName: draft.displayName.trim(),
        businessName: draft.businessName?.trim() || undefined,
        businessDescription: draft.businessDescription?.trim() || undefined,
        contactMobile: draft.contactMobile?.trim() || undefined,
      });
    }

    // 2. Add Address
    if (draft.addressLine1 && draft.city && draft.postalCode) {
      try {
        await sellerApi.addAddress({
          addressType: 'BUSINESS',
          addressLine1: draft.addressLine1.trim(),
          addressLine2: draft.addressLine2?.trim() || undefined,
          city: draft.city.trim(),
          state: draft.state.trim(),
          postalCode: draft.postalCode.trim(),
          country: 'IN',
          isPrimary: true,
        });
      } catch {
        // Address might already exist or handled
      }
    }

    // 3. Submit documents if provided
    if (draft.documents && draft.documents.length > 0) {
      for (const doc of draft.documents) {
        try {
          await sellerApi.submitDocument({
            documentType: doc.documentType,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            fileBase64: doc.fileBase64,
          });
        } catch {
          // Non-blocking document submission attempt
        }
      }
    }

    // 4. Update payout details
    await sellerApi.updateProfile({
      payoutDetails: {
        accountHolderName: draft.accountHolderName.trim(),
        bankAccountNumber: draft.bankAccountNumber.trim(),
        ifscCode: draft.ifscCode.trim().toUpperCase(),
        bankName: 'Indian Scheduled Bank',
        accountType: 'CURRENT',
      },
      gstin: draft.gstin?.trim() || undefined,
    });

    // 5. If was rejected, trigger resubmission
    if (profile?.status === 'REJECTED') {
      try {
        await sellerApi.resubmitVerification();
      } catch {
        // Ignored if state changed
      }
    }

    const refreshed = await sellerApi.getProfile();
    return refreshed || profile;
  },

  // ================= PHASE 8.2: SELLER CATALOG & VARIANT MATRIX =================

  /**
   * Fetch seller's own apparel products with optional status/search/category filters.
   */
  async getProducts(params?: {
    status?: ProductStatus;
    search?: string;
    categoryId?: string;
    page?: number;
    limit?: number;
  }): Promise<ProductDto[]> {
    const response = await apiClient.get<
      ApiResponse<{ products: ProductDto[] } | ProductDto[]> | { products: ProductDto[] }
    >('/sellers/me/products', { params });
    const raw = response.data as any;
    if (raw?.data?.items && Array.isArray(raw.data.items)) {
      return raw.data.items;
    }
    if (raw?.data?.products && Array.isArray(raw.data.products)) {
      return raw.data.products;
    }
    if (Array.isArray(raw?.items)) {
      return raw.items;
    }
    if (Array.isArray(raw?.data)) {
      return raw.data;
    }
    if (Array.isArray(raw?.products)) {
      return raw.products;
    }
    return [];
  },

  /**
   * Fetch a single seller-owned product with full variants and images.
   */
  async getProductById(productId: string): Promise<ProductDto> {
    const response = await apiClient.get<
      ApiResponse<{ product: ProductDto } | ProductDto> | { product: ProductDto }
    >(`/sellers/me/products/${productId}`);
    const raw = response.data as any;
    if (raw?.data?.product) return raw.data.product;
    if (raw?.product) return raw.product;
    if (raw?.data) return raw.data;
    return raw;
  },

  /**
   * Create a new apparel product with Size x Color variant matrix.
   */
  async createProduct(payload: CreateProductPayload): Promise<ProductDto> {
    const response = await apiClient.post<
      ApiResponse<{ product: ProductDto }> | { product: ProductDto }
    >('/sellers/me/products', payload);
    const raw = response.data as any;
    if (raw?.data?.product) return raw.data.product;
    if (raw?.product) return raw.product;
    if (raw?.data) return raw.data;
    return raw;
  },

  /**
   * Update product details, pricing, category, or visibility status.
   */
  async updateProduct(productId: string, payload: UpdateProductPayload): Promise<ProductDto> {
    const response = await apiClient.patch<
      ApiResponse<{ product: ProductDto }> | { product: ProductDto }
    >(`/sellers/me/products/${productId}`, payload);
    const raw = response.data as any;
    if (raw?.data?.product) return raw.data.product;
    if (raw?.product) return raw.product;
    if (raw?.data) return raw.data;
    return raw;
  },

  /**
   * Pause product listing ("Currently unavailable").
   */
  async pauseProduct(productId: string): Promise<ProductDto> {
    const response = await apiClient.post(`/sellers/me/products/${productId}/pause`);
    const raw = response.data as any;
    return raw?.data?.product || raw?.product || raw?.data || raw;
  },

  /**
   * Activate a paused/hidden product listing.
   */
  async activateProduct(productId: string): Promise<ProductDto> {
    const response = await apiClient.post(`/sellers/me/products/${productId}/activate`);
    const raw = response.data as any;
    return raw?.data?.product || raw?.product || raw?.data || raw;
  },

  /**
   * Soft-delete / archive a product listing.
   */
  async deleteProduct(productId: string): Promise<void> {
    await apiClient.delete(`/sellers/me/products/${productId}`);
  },

  /**
   * Duplicate an existing product with a new SKU.
   */
  async duplicateProduct(
    productId: string,
    payload: DuplicateProductPayload
  ): Promise<ProductDto> {
    const response = await apiClient.post(
      `/sellers/me/products/${productId}/duplicate`,
      payload
    );
    const raw = response.data as any;
    return raw?.data?.product || raw?.product || raw?.data || raw;
  },

  /**
   * Adjust stock quantity for a specific Size x Color variant.
   */
  async adjustVariantStock(
    variantId: string,
    payload: AdjustVariantStockPayload
  ): Promise<any> {
    const response = await apiClient.patch(
      `/sellers/me/variants/${variantId}/inventory`,
      payload
    );
    return response.data;
  },

  /**
   * Fetch seller's approved categories with their assigned Size Sets.
   */
  async getApprovedCategoriesWithSizeSets(): Promise<SellerCategoryItemDto[]> {
    const [approvedRes, publicRes] = await Promise.all([
      apiClient.get('/sellers/me/categories'),
      apiClient.get('/categories').catch(() => null),
    ]);

    // Index all public categories & subcategories by id so we can enrich Size Sets
    const categoryById = new Map<string, any>();
    const publicRaw = publicRes?.data as any;
    const publicList =
      publicRaw?.data?.categories || publicRaw?.categories || publicRaw?.data || [];
    if (Array.isArray(publicList)) {
      for (const cat of publicList) {
        if (cat?.id) categoryById.set(cat.id, cat);
        if (Array.isArray(cat?.subcategories)) {
          for (const sub of cat.subcategories) {
            if (sub?.id) categoryById.set(sub.id, sub);
          }
        }
      }
    }

    const raw = approvedRes.data as any;
    const list = raw?.data?.categories || raw?.categories || raw?.data || [];
    if (!Array.isArray(list)) {
      return [];
    }

    const enriched = await Promise.all(
      list.map(async (item: any) => {
        const cat = item.category || item;
        const resolvedId = cat.id || item.categoryId || item.id;
        let fullCat = resolvedId ? categoryById.get(resolvedId) : undefined;

        if (!cat.sizeSet && !fullCat?.sizeSet && resolvedId) {
          try {
            const detailRes = await apiClient.get(`/categories/${resolvedId}`);
            const detailRaw = detailRes.data as any;
            fullCat = detailRaw?.data?.category || detailRaw?.category || detailRaw?.data || fullCat;
          } catch {
            // Non-blocking fallback
          }
        }

        return {
          ...cat,
          id: resolvedId,
          sizeSetId: cat.sizeSetId || fullCat?.sizeSetId || null,
          sizeSet: cat.sizeSet || fullCat?.sizeSet || null,
          sellerStatus: item.status || cat.sellerStatus || 'APPROVED',
          sellerCategoryId: item.sellerCategoryId || item.id || cat.sellerCategoryId,
        };
      })
    );

    return enriched;
  },

  // ================= PHASE 8.3: SPLIT-ORDER FULFILLMENT & DISPUTE DESK =================

  /**
   * Fetch order items assigned to this seller (paginated).
   */
  async getOrders(params?: SellerOrdersQueryParams): Promise<SellerOrdersResponseDto> {
    const response = await apiClient.get<SellerOrdersEnvelope>('/sellers/me/orders', {
      params,
    });
    return unwrapSellerOrdersResponse(
      response.data,
      params?.page ?? 1,
      params?.limit ?? 50
    );
  },

  /**
   * Advance or cancel fulfillment status for a seller's order item.
   */
  async updateOrderItemStatus(
    orderId: string,
    orderItemId: string,
    payload: UpdateFulfillmentStatusPayload
  ): Promise<SellerOrderItemDto> {
    const response = await apiClient.patch<OrderItemEnvelope>(
      `/sellers/me/orders/${orderId}/items/${orderItemId}/status`,
      payload
    );
    return unwrapOrderItemResponse(response.data);
  },

  /**
   * Submit delivery proof for a contested non-delivery dispute.
   */
  async submitDisputeProof(
    orderId: string,
    orderItemId: string,
    payload: SubmitDisputeProofPayload
  ): Promise<SellerOrderItemDto> {
    const response = await apiClient.post<OrderItemEnvelope>(
      `/sellers/me/orders/${orderId}/items/${orderItemId}/dispute-proof`,
      payload
    );
    return unwrapOrderItemResponse(response.data);
  },

  // ================= PHASE 8.4: RETURNS PHYSICAL INSPECTION & SETTLEMENT LEDGER =================

  /**
   * Fetch return requests assigned to this seller (paginated).
   */
  async getReturns(params?: SellerReturnsQueryParams): Promise<SellerReturnsResponseDto> {
    const response = await apiClient.get<PaginatedEnvelope<SellerReturnRequestDto>>(
      '/sellers/me/returns',
      { params }
    );
    return unwrapPaginatedResponse(response.data, params?.page ?? 1, params?.limit ?? 20);
  },

  /**
   * Confirm physical receipt of a returned parcel (IN_TRANSIT -> RECEIVED).
   */
  async confirmReturnReceipt(returnRequestId: string): Promise<SellerReturnRequestDto> {
    const response = await apiClient.post<ReturnRequestEnvelope>(
      `/sellers/me/returns/${returnRequestId}/received`
    );
    return unwrapReturnRequestResponse(response.data);
  },

  /**
   * Verify returned garment condition and approve refund (RECEIVED -> VERIFIED).
   */
  async verifyReturn(
    returnRequestId: string,
    payload?: SellerVerifyReturnPayload
  ): Promise<SellerReturnRequestDto> {
    const response = await apiClient.post<ReturnRequestEnvelope>(
      `/sellers/me/returns/${returnRequestId}/verify`,
      payload ?? {}
    );
    return unwrapReturnRequestResponse(response.data);
  },

  /**
   * Reject returned garment on physical inspection (RECEIVED -> REJECTED_ON_INSPECTION).
   */
  async rejectReturnInspection(
    returnRequestId: string,
    payload: SellerRejectInspectionPayload
  ): Promise<SellerReturnRequestDto> {
    const response = await apiClient.post<ReturnRequestEnvelope>(
      `/sellers/me/returns/${returnRequestId}/reject-inspection`,
      payload
    );
    return unwrapReturnRequestResponse(response.data);
  },

  /**
   * Fetch weekly settlement statements for this seller (paginated).
   */
  async getSettlements(
    params?: SellerSettlementsQueryParams
  ): Promise<SellerSettlementsResponseDto> {
    const response = await apiClient.get<PaginatedEnvelope<SettlementDto>>(
      '/sellers/me/settlements',
      { params }
    );
    return unwrapPaginatedResponse(response.data, params?.page ?? 1, params?.limit ?? 20);
  },

  /**
   * Fetch itemized breakdown report for a specific settlement batch.
   */
  async getSettlementReport(settlementId: string): Promise<SettlementReportDto> {
    const response = await apiClient.get<SettlementReportEnvelope>(
      `/sellers/me/settlements/${settlementId}/report`
    );
    return unwrapSettlementReportResponse(response.data);
  },

  /**
   * Fetch carried-forward SellerAdjustment debit balance and ledger entries.
   */
  async getAdjustments(): Promise<SellerAdjustmentsLedgerDto> {
    const response = await apiClient.get<SellerAdjustmentsEnvelope>('/sellers/me/adjustments');
    return unwrapSellerAdjustmentsResponse(response.data);
  },
};

export const SELLER_QUERY_KEYS = {
  me: ['seller', 'me'] as const,
  categoriesAvailable: ['seller', 'categories', 'available'] as const,
  approvedCategories: ['seller', 'categories', 'approved', 'v2'] as const,
  products: ['seller', 'products', 'v2'] as const,
  product: (productId: string) => ['seller', 'products', 'v2', productId] as const,
  orders: ['seller', 'orders'] as const,
  returns: ['seller', 'returns'] as const,
  settlements: ['seller', 'settlements'] as const,
  settlementReport: (settlementId: string) =>
    ['seller', 'settlements', settlementId, 'report'] as const,
  adjustments: ['seller', 'adjustments'] as const,
};

export function useSellerProfile(enabled: boolean = true) {
  return useQuery({
    queryKey: SELLER_QUERY_KEYS.me,
    queryFn: () => sellerApi.getProfile(),
    enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useSellerAvailableCategories(enabled: boolean = true) {
  return useQuery({
    queryKey: SELLER_QUERY_KEYS.categoriesAvailable,
    queryFn: () => sellerApi.getAvailableCategories(),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useRequestCategoriesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryIds: string[]) => sellerApi.requestCategories(categoryIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.categoriesAvailable });
    },
  });
}

export function useSubmitKycMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: SellerKycDraft) => sellerApi.submitKycComplete(draft),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.me });
    },
  });
}

export function useSellerProducts(
  params?: { status?: ProductStatus; search?: string; categoryId?: string },
  enabled: boolean = true
) {
  return useQuery({
    queryKey: [...SELLER_QUERY_KEYS.products, params || {}],
    queryFn: () => sellerApi.getProducts(params),
    enabled,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useSellerProduct(productId?: string) {
  return useQuery({
    queryKey: SELLER_QUERY_KEYS.product(productId || 'new'),
    queryFn: () => sellerApi.getProductById(productId!),
    enabled: Boolean(productId),
    staleTime: 30 * 1000,
  });
}

export function useSellerApprovedCategories(enabled: boolean = true) {
  return useQuery({
    queryKey: SELLER_QUERY_KEYS.approvedCategories,
    queryFn: () => sellerApi.getApprovedCategoriesWithSizeSets(),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useCreateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateProductPayload) => sellerApi.createProduct(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useUpdateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, payload }: { productId: string; payload: UpdateProductPayload }) =>
      sellerApi.updateProduct(productId, payload),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.product(vars.productId) });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useToggleProductStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, nextStatus }: { productId: string; nextStatus: 'ACTIVE' | 'PAUSED' }) =>
      nextStatus === 'PAUSED'
        ? sellerApi.pauseProduct(productId)
        : sellerApi.activateProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useDeleteProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) => sellerApi.deleteProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useDuplicateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, payload }: { productId: string; payload: DuplicateProductPayload }) =>
      sellerApi.duplicateProduct(productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useAdjustVariantStockMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      variantId,
      payload,
    }: {
      variantId: string;
      payload: AdjustVariantStockPayload;
    }) => sellerApi.adjustVariantStock(variantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useSellerOrders(
  params?: SellerOrdersQueryParams,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: [...SELLER_QUERY_KEYS.orders, params ?? {}],
    queryFn: () => sellerApi.getOrders(params),
    enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useUpdateFulfillmentStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      orderItemId,
      payload,
    }: {
      orderId: string;
      orderItemId: string;
      payload: UpdateFulfillmentStatusPayload;
    }) => sellerApi.updateOrderItemStatus(orderId, orderItemId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.orders });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useSubmitDisputeProofMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      orderItemId,
      payload,
    }: {
      orderId: string;
      orderItemId: string;
      payload: SubmitDisputeProofPayload;
    }) => sellerApi.submitDisputeProof(orderId, orderItemId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.orders });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

// ================= PHASE 8.4 HOOKS =================

export function useSellerReturns(
  params?: SellerReturnsQueryParams,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: [...SELLER_QUERY_KEYS.returns, params ?? {}],
    queryFn: () => sellerApi.getReturns(params),
    enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useConfirmReturnReceiptMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (returnRequestId: string) =>
      sellerApi.confirmReturnReceipt(returnRequestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.returns });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useVerifyReturnMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      returnRequestId,
      payload,
    }: {
      returnRequestId: string;
      payload?: SellerVerifyReturnPayload;
    }) => sellerApi.verifyReturn(returnRequestId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.returns });
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.products });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useRejectReturnInspectionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      returnRequestId,
      payload,
    }: {
      returnRequestId: string;
      payload: SellerRejectInspectionPayload;
    }) => sellerApi.rejectReturnInspection(returnRequestId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SELLER_QUERY_KEYS.returns });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useSellerSettlements(
  params?: SellerSettlementsQueryParams,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: [...SELLER_QUERY_KEYS.settlements, params ?? {}],
    queryFn: () => sellerApi.getSettlements(params),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useSellerSettlementReport(settlementId?: string) {
  return useQuery({
    queryKey: SELLER_QUERY_KEYS.settlementReport(settlementId ?? 'none'),
    queryFn: () => sellerApi.getSettlementReport(settlementId!),
    enabled: Boolean(settlementId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useSellerAdjustments(enabled: boolean = true) {
  return useQuery({
    queryKey: SELLER_QUERY_KEYS.adjustments,
    queryFn: () => sellerApi.getAdjustments(),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
