/**
 * API Type Definitions complying with SRS v1.2 and docs/api/frontend-sync-guide.md
 * All Enums strictly in UPPER_SNAKE_CASE
 */

export enum ProductStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  HIDDEN = 'HIDDEN',
  SOFT_DELETED = 'SOFT_DELETED',
  REMOVED_BY_ADMIN = 'REMOVED_BY_ADMIN',
}

export type ProductVisibilityStatus = ProductStatus;

export enum SellerStatus {
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
  BLOCKED = 'BLOCKED',
}

export enum SellerType {
  INDIVIDUAL = 'INDIVIDUAL',
  BUSINESS = 'BUSINESS',
}

export enum OrderItemStatus {
  PLACED = 'PLACED',
  PACKED = 'PACKED',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
  NOT_RECEIVED_UNDER_DISPUTE = 'NOT_RECEIVED_UNDER_DISPUTE',
}

export enum OrderStatus {
  PLACED = 'PLACED',
  PARTIALLY_SHIPPED = 'PARTIALLY_SHIPPED',
  PARTIALLY_DELIVERED = 'PARTIALLY_DELIVERED',
  DELIVERED = 'DELIVERED',
  PARTIALLY_CANCELLED = 'PARTIALLY_CANCELLED',
  CANCELLED = 'CANCELLED',
  UNDER_DISPUTE = 'UNDER_DISPUTE',
}

export interface ProductImageDto {
  id: string;
  imageUrl: string;
  isPrimary: boolean;
  displayOrder?: number;
}

export interface ProductVariantDto {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  stockQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  priceOverride?: number | null;
  sizeSetValueId?: string | null;
  isActive: boolean;
  images?: ProductImageDto[];
}

export interface SellerSummaryDto {
  id: string;
  displayName: string;
  businessName?: string | null;
  sellerType: SellerType;
  status: SellerStatus;
  sinceYear?: number | string;
  city?: string;
  isVerified?: boolean;
}

export interface SizeSetValueDto {
  id: string;
  sizeSetId?: string;
  value: string;
  displayName?: string;
  sortOrder: number;
  isActive?: boolean;
}

export interface SizeSetDto {
  id: string;
  name: string;
  code: string;
  description?: string;
  isActive?: boolean;
  values?: SizeSetValueDto[];
  sizes?: string[];
}

export interface ProductDto {
  id: string;
  sellerId: string;
  subcategoryId: string;
  categoryId?: string;
  title: string;
  name?: string;
  description: string;
  sku?: string;
  price: number;
  compareAtPrice?: number | null;
  mrp?: number | null;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  seller?: SellerSummaryDto;
  category?: CategoryDto;
  variants: ProductVariantDto[];
  images?: ProductImageDto[];
  primaryImage?: string;
  availableQuantity?: number;
  variantCount?: number;
  isLowStock?: boolean;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  parentId?: string | null;
  parentCategoryId?: string | null;
  sizeSetId?: string | null;
  sizeSet?: SizeSetDto | null;
  subcategories?: CategoryDto[];
}

export interface CartItemDto {
  id: string;
  productId: string;
  variantId: string;
  productTitle: string;
  sku: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
  itemTotal: number;
  availableStock: number;
  isAvailable: boolean;
  imageUrl?: string;
}

export interface CartSellerGroupDto {
  sellerId: string;
  sellerName: string;
  sellerSubtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  amountRemainingForFreeShipping: number;
  isFreeShippingUnlocked: boolean;
  items: CartItemDto[];
}

export interface CartResponseDto {
  cartId: string;
  sellerGroups: CartSellerGroupDto[];
  cartSubtotal: number;
  totalShippingFee: number;
  grandTotal: number;
}

export interface CustomerAddressDto {
  id: string;
  customerId?: string;
  fullName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  addressType?: 'HOME' | 'WORK' | 'OTHER';
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCustomerAddressDto {
  fullName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  addressType?: 'HOME' | 'WORK' | 'OTHER';
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
}

export interface InitiateCheckoutDto {
  shippingAddressId: string;
  idempotencyKey?: string;
}

export interface CheckoutResponseData {
  orderId: string;
  orderNumber: string;
  paymentReference: string;
  providerOrderReference?: string;
  amount: number;
  currency: string;
  expiresAt: string;
}

export interface CheckoutResponseDto {
  success: boolean;
  data: CheckoutResponseData;
  message?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface OrderItemDto {
  id: string;
  orderId?: string;
  productId: string;
  variantId: string;
  sellerId: string;
  productName: string;
  sku: string;
  sizeSnapshot?: string;
  colorSnapshot?: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  totalAmount: number;
  status: OrderItemStatus;
  courierName?: string | null;
  trackingNumber?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  sellerName?: string;
  disputeStatus?: string | null;
  notReceivedReportedAt?: string | null;
  returnRequests?: ReturnRequestDto[];
  returnRequestId?: string | null;
  returnStatus?: ReturnRequestStatus | null;
  product?: {
    id: string;
    name?: string;
    images?: { imageUrl: string }[];
  };
  seller?: {
    id: string;
    displayName: string;
    businessName?: string;
  };
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  customerId: string;
  orderStatus: OrderStatus;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  currency: string;
  subtotal: number;
  shippingAmount: number;
  discountAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  createdAt: string;
  updatedAt?: string;
  shippingAddressSnapshot?: CustomerAddressDto | Record<string, any>;
  orderItems: OrderItemDto[];
}

export interface CancelOrderDto {
  reason: string;
  orderItemIds?: string[];
}

export enum ReturnRequestStatus {
  PENDING = 'PENDING',
  REQUESTED = 'REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  IN_TRANSIT = 'IN_TRANSIT',
  PICKUP_SCHEDULED = 'PICKUP_SCHEDULED',
  RECEIVED = 'RECEIVED',
  VERIFIED = 'VERIFIED',
  REJECTED_ON_INSPECTION = 'REJECTED_ON_INSPECTION',
  REFUNDED = 'REFUNDED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface CreateReturnRequestDto {
  returnQuantity?: number;
  reason: string;
  reasonCategory?: string;
  faultClassification?: 'SELLER_FAULT' | 'CUSTOMER_FAULT';
  customerComments?: string;
  photoUrls?: string[];
}

export interface CustomerShipReturnDto {
  courierName: string;
  trackingNumber: string;
}

export interface ReportNotReceivedDto {
  reason: string;
  notes?: string;
}

export interface ReturnRequestDto {
  id: string;
  orderId: string;
  orderItemId: string;
  returnQuantity: number;
  reason: string;
  reasonCategory?: string;
  faultClassification?: 'SELLER_FAULT' | 'CUSTOMER_FAULT' | string;
  status: ReturnRequestStatus;
  customerComments?: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  shippedAt?: string | null;
  receivedAt?: string | null;
  verifiedAt?: string | null;
  rejectedAt?: string | null;
  refundedAt?: string | null;
  adminRemarks?: string | null;
  sellerRemarks?: string | null;
  photoUrls?: string[];
  refundAmount?: number;
  createdAt: string;
  updatedAt?: string;
  orderItem?: OrderItemDto;
}

export type SellerWorkspace = 'CUSTOMER' | 'SELLER';

export enum SellerVerificationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface SellerVerificationDto {
  id: string;
  submissionNumber: number;
  status: SellerVerificationStatus | string;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  documents?: Array<{
    id: string;
    documentType: string;
    documentUrl: string;
    fileName?: string;
  }>;
}

export interface SellerAddressDto {
  id: string;
  sellerId?: string;
  addressType: 'BUSINESS' | 'PICKUP' | 'RETURN' | string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  isDefaultPickup?: boolean;
  isDefaultReturn?: boolean;
}

export interface SellerProfileDto {
  id: string;
  userId: string;
  sellerType: SellerType;
  displayName: string;
  businessName?: string | null;
  businessDescription?: string | null;
  contactEmail: string;
  contactMobile?: string | null;
  gstin?: string | null;
  status: SellerStatus;
  payoutDetails?: {
    accountHolderName?: string;
    bankAccountNumber?: string;
    ifscCode?: string;
    bankName?: string;
    accountType?: string;
    upiId?: string;
  } | null;
  addresses?: SellerAddressDto[];
  verification?: SellerVerificationDto | null;
  createdAt?: string;
  updatedAt?: string;
}

export type BusinessType = 'INDIVIDUAL' | 'BUSINESS';

export enum DocumentType {
  AADHAAR = 'AADHAAR',
  PAN = 'PAN',
  GST = 'GST',
  PHOTOGRAPH = 'PHOTOGRAPH',
  OTHER = 'OTHER',
}

export enum SellerCategoryStatus {
  NOT_REQUESTED = 'NOT_REQUESTED',
  REQUESTED = 'REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  REVOKED = 'REVOKED',
}

export interface SellerCategoryItemDto {
  id: string;
  categoryId?: string;
  name: string;
  slug: string;
  description?: string;
  parentCategoryId?: string | null;
  parentCategory?: { id: string; name: string } | null;
  sizeSetId?: string | null;
  sizeSet?: SizeSetDto | null;
  sellerStatus: SellerCategoryStatus | 'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'REVOKED';
  sellerCategoryId?: string | null;
}

export interface CreateProductVariantPayload {
  size: string;
  color: string;
  sku: string;
  stockQuantity: number;
  lowStockThreshold?: number;
  priceOverride?: number;
}

export interface CreateProductPayload {
  name: string;
  description?: string;
  sku?: string;
  price: number;
  compareAtPrice?: number;
  categoryId: string;
  initialStock?: number;
  lowStockThreshold?: number;
  variants: CreateProductVariantPayload[];
  images?: Array<{
    imageUrl: string;
    isPrimary?: boolean;
    displayOrder?: number;
  }>;
  specifications?: Array<{
    name: string;
    value: string;
    displayOrder?: number;
  }>;
}

export interface UpdateProductPayload {
  name?: string;
  description?: string;
  price?: number;
  compareAtPrice?: number;
  categoryId?: string;
  status?: ProductStatus;
}

export interface DuplicateProductPayload {
  newSku: string;
  name?: string;
  initialStock?: number;
}

export interface AdjustVariantStockPayload {
  quantity: number;
  mode?: 'SET' | 'ADD' | 'REMOVE';
  reason: string;
  lowStockThreshold?: number;
}

export interface SellerKycDraft {
  step: number;
  businessType: BusinessType;
  displayName: string;
  businessName?: string;
  businessDescription?: string;
  contactEmail: string;
  contactMobile?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  aadhaarNumber: string;
  panNumber: string;
  gstin?: string;
  bankAccountNumber: string;
  confirmBankAccountNumber: string;
  ifscCode: string;
  accountHolderName: string;
  documents?: Array<{
    documentType: DocumentType | string;
    fileName: string;
    mimeType: string;
    fileBase64: string;
  }>;
}

export interface CreateSellerProfileDto {
  sellerType: SellerType | BusinessType;
  displayName: string;
  businessName?: string;
  businessDescription?: string;
  contactEmail: string;
  contactMobile?: string;
}

export interface CreateSellerAddressDto {
  addressType: 'BUSINESS' | 'PICKUP' | 'RETURN' | string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  isPrimary?: boolean;
}

export interface SubmitDocumentDto {
  documentType: DocumentType | string;
  fileName: string;
  mimeType: string;
  fileBase64: string;
}

export interface UpdateSellerPayoutDto {
  payoutDetails: {
    accountHolderName: string;
    bankAccountNumber: string;
    ifscCode: string;
    bankName?: string;
    accountType?: string;
    upiId?: string;
  };
  businessName?: string;
  businessDescription?: string;
  contactMobile?: string;
  gstin?: string;
}

// ================= PHASE 8.3: SELLER SPLIT-ORDER FULFILLMENT & DISPUTE DESK =================

export interface OrderItemHistoryDto {
  id: string;
  orderItemId: string;
  previousStatus?: string | null;
  newStatus: string;
  eventType: string;
  reason?: string | null;
  changedBy?: string | null;
  createdAt: string;
}

export interface SellerOrderSummaryDto {
  id: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | string;
  shippingAddressSnapshot?: Partial<CustomerAddressDto> | null;
  createdAt: string;
}

export interface SellerOrderItemDto {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  sellerId: string;
  productName: string;
  sku: string;
  sizeSnapshot?: string | null;
  colorSnapshot?: string | null;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  shippingFeeShare?: number;
  totalAmount: number;
  status: OrderItemStatus;
  courierName?: string | null;
  trackingCarrier?: string | null;
  trackingNumber?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  disputeStatus?: string | null;
  notReceivedReportedAt?: string | null;
  notReceivedReason?: string | null;
  notReceivedNotes?: string | null;
  sellerProofNotes?: string | null;
  sellerProofDocumentUrl?: string | null;
  disputeAdminNotes?: string | null;
  resolutionOutcome?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  order?: SellerOrderSummaryDto;
  product?: {
    id: string;
    name?: string;
    images?: ProductImageDto[];
  };
  history?: OrderItemHistoryDto[];
}

export interface SellerOrdersQueryParams {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  startDate?: string;
  endDate?: string;
}

export interface SellerOrdersResponseDto {
  items: SellerOrderItemDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UpdateFulfillmentStatusPayload {
  status: OrderItemStatus;
  courierName?: string;
  trackingCarrier?: string;
  trackingNumber?: string;
}

export interface SubmitDisputeProofPayload {
  proofNotes: string;
  proofDocumentUrl?: string;
  courierName?: string;
  trackingNumber?: string;
}

// ================= PHASE 8.4: RETURNS PHYSICAL INSPECTION & SETTLEMENT LEDGER =================

export interface SellerReturnCustomerDto {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
}

export interface SellerReturnRefundDto {
  id: string;
  refundAmount: number | string;
  currency?: string;
  status: string;
  processedAt?: string | null;
}

export interface SellerReturnRequestDto {
  id: string;
  orderId: string;
  orderItemId: string;
  customerId?: string;
  sellerId?: string;
  returnQuantity: number;
  reason: string;
  reasonCategory?: string | null;
  faultClassification?: 'SELLER_FAULT' | 'CUSTOMER_FAULT' | string | null;
  status: ReturnRequestStatus;
  customerComments?: string | null;
  sellerComments?: string | null;
  adminRemarks?: string | null;
  rejectionReason?: string | null;
  pickupCarrier?: string | null;
  pickupTrackingNumber?: string | null;
  pickupScheduledAt?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  receivedAt?: string | null;
  completedAt?: string | null;
  photoUrls?: string[];
  createdAt: string;
  updatedAt?: string;
  orderItem?: OrderItemDto | SellerOrderItemDto | null;
  customer?: SellerReturnCustomerDto | null;
  refund?: SellerReturnRefundDto | null;
}

export interface SellerReturnsQueryParams {
  page?: number;
  limit?: number;
  status?: ReturnRequestStatus;
  orderId?: string;
}

export interface SellerReturnsResponseDto {
  items: SellerReturnRequestDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SellerVerifyReturnPayload {
  comments?: string;
}

export interface SellerRejectInspectionPayload {
  reason: string;
  photoUrls?: string[];
}

export enum SettlementBatchStatus {
  GENERATED = 'GENERATED',
  APPROVED = 'APPROVED',
  SETTLED = 'SETTLED',
  CANCELLED = 'CANCELLED',
}

export enum SettlementPayoutMethod {
  BANK_TRANSFER = 'BANK_TRANSFER',
  UPI = 'UPI',
  MANUAL = 'MANUAL',
}

export enum LedgerDirection {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export enum AdjustmentStatus {
  PENDING = 'PENDING',
  APPLIED = 'APPLIED',
  WRITTEN_OFF = 'WRITTEN_OFF',
  CANCELLED = 'CANCELLED',
}

export type AdjustmentType =
  | 'SETTLEMENT_SHORTFALL_DEBIT'
  | 'DISPUTE_CHARGE_DEBIT'
  | 'SELLER_FAULT_RETURN_SHIPPING_DEBIT'
  | 'MANUAL_DEBIT'
  | 'MANUAL_CREDIT'
  | 'WRITE_OFF';

export interface SettlementItemDto {
  id: string;
  settlementId: string;
  orderItemId: string;
  sellerId: string;
  grossAmount: number | string;
  commissionRate: number | string;
  commissionAmount: number | string;
  refundAmount?: number | string;
  adjustmentAmount?: number | string;
  netAmount: number | string;
  status: string;
  createdAt: string;
}

export interface SellerAdjustmentDto {
  id: string;
  sellerId: string;
  type: AdjustmentType | string;
  amount: number | string;
  direction: LedgerDirection;
  status: AdjustmentStatus;
  reason: string;
  orderItemId?: string | null;
  returnRequestId?: string | null;
  originatingSettlementId?: string | null;
  appliedInSettlementId?: string | null;
  appliedAt?: string | null;
  isWrittenOff: boolean;
  writtenOffReason?: string | null;
  createdAt: string;
  orderItem?: {
    id: string;
    productName: string;
    sku: string;
  } | null;
  returnRequest?: {
    id: string;
    reason: string;
  } | null;
}

export interface SettlementDto {
  id: string;
  settlementNumber: string;
  sellerId: string;
  periodFrom: string;
  periodTo: string;
  grossAmount: number | string;
  commissionAmount: number | string;
  refundDeductions: number | string;
  adjustmentAmount: number | string;
  netSettlementAmount: number | string;
  currency: string;
  status: SettlementBatchStatus;
  payoutMethod: SettlementPayoutMethod | string;
  payoutReference?: string | null;
  payoutNotes?: string | null;
  processedAt?: string | null;
  createdAt: string;
  items?: SettlementItemDto[];
  appliedAdjustments?: SellerAdjustmentDto[];
  originatingAdjustments?: SellerAdjustmentDto[];
}

export interface SellerSettlementsQueryParams {
  page?: number;
  limit?: number;
  status?: SettlementBatchStatus;
}

export interface SellerSettlementsResponseDto {
  items: SettlementDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SettlementReportItemDto {
  settlementNumber: string;
  orderNumber: string;
  productName: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  netAmount: number;
  deliveredAt?: string | null;
}

export interface SettlementReportSummaryDto {
  grossAmount: number;
  commissionAmount: number;
  refundDeductions: number;
  adjustmentAmount: number;
  netSettlementAmount: number;
  currency: string;
}

export interface SettlementReportDto {
  settlementNumber: string;
  sellerName: string;
  periodFrom: string;
  periodTo: string;
  status: SettlementBatchStatus;
  payoutMethod: SettlementPayoutMethod | string;
  payoutReference?: string | null;
  payoutNotes?: string | null;
  summary: SettlementReportSummaryDto;
  items: SettlementReportItemDto[];
  appliedAdjustments?: SellerAdjustmentDto[];
  originatingAdjustments?: SellerAdjustmentDto[];
}

export interface SellerAdjustmentsLedgerDto {
  currentDebitBalance: number;
  adjustments: SellerAdjustmentDto[];
}




