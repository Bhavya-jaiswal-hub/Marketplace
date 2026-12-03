import { apiClient, API_BASE_URL, setAuthToken, getAuthToken } from '@/api/client';
import { queryClient } from '@/api/query-client';
import {
  ProductStatus,
  SellerStatus,
  OrderItemStatus,
  OrderStatus,
} from '@/api/types';

describe('API Client & Backend Contracts', () => {
  beforeEach(() => {
    setAuthToken(null);
  });

  test('Target URL defaults to http://localhost:3000/api/v1', () => {
    expect(API_BASE_URL).toBe('http://localhost:3000/api/v1');
    expect(apiClient.defaults.baseURL).toBe('http://localhost:3000/api/v1');
  });

  test('Auth token setter and getter operate correctly', () => {
    expect(getAuthToken()).toBeNull();
    setAuthToken('mock-jwt-token-xyz');
    expect(getAuthToken()).toBe('mock-jwt-token-xyz');
  });

  test('TanStack Query client has production defaults configured', () => {
    const defaultOptions = queryClient.getDefaultOptions();
    expect(defaultOptions.queries?.staleTime).toBe(1000 * 60 * 5); // 5 minutes
    expect(defaultOptions.queries?.retry).toBe(1);
    expect(defaultOptions.queries?.refetchOnWindowFocus).toBe(false);
  });

  test('API Enumerations conform strictly to UPPER_SNAKE_CASE (SRS §8)', () => {
    // ProductStatus
    expect(ProductStatus.ACTIVE).toBe('ACTIVE');
    expect(ProductStatus.PAUSED).toBe('PAUSED');
    expect(ProductStatus.HIDDEN).toBe('HIDDEN');
    expect(ProductStatus.SOFT_DELETED).toBe('SOFT_DELETED');
    expect(ProductStatus.REMOVED_BY_ADMIN).toBe('REMOVED_BY_ADMIN');

    // SellerStatus
    expect(SellerStatus.PENDING_APPROVAL).toBe('PENDING_APPROVAL');
    expect(SellerStatus.APPROVED).toBe('APPROVED');
    expect(SellerStatus.REJECTED).toBe('REJECTED');
    expect(SellerStatus.SUSPENDED).toBe('SUSPENDED');
    expect(SellerStatus.BLOCKED).toBe('BLOCKED');

    // OrderItemStatus
    expect(OrderItemStatus.PLACED).toBe('PLACED');
    expect(OrderItemStatus.PACKED).toBe('PACKED');
    expect(OrderItemStatus.SHIPPED).toBe('SHIPPED');
    expect(OrderItemStatus.DELIVERED).toBe('DELIVERED');
    expect(OrderItemStatus.CANCELLED).toBe('CANCELLED');
    expect(OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE).toBe(
      'NOT_RECEIVED_UNDER_DISPUTE'
    );

    // OrderStatus
    expect(OrderStatus.PLACED).toBe('PLACED');
    expect(OrderStatus.PARTIALLY_SHIPPED).toBe('PARTIALLY_SHIPPED');
    expect(OrderStatus.DELIVERED).toBe('DELIVERED');
    expect(OrderStatus.UNDER_DISPUTE).toBe('UNDER_DISPUTE');
  });
});
