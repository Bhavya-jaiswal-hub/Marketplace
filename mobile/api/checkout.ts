import { apiClient } from './client';
import {
  ApiResponse,
  CustomerAddressDto,
  CreateCustomerAddressDto,
  InitiateCheckoutDto,
  CheckoutResponseDto,
  CheckoutResponseData,
} from './types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export * from './types';

export const CHECKOUT_QUERY_KEYS = {
  addresses: ['customer-addresses'] as const,
};

export const checkoutApi = {
  fetchAddresses: async (): Promise<CustomerAddressDto[]> => {
    const response = await apiClient.get<ApiResponse<CustomerAddressDto[]> | CustomerAddressDto[]>(
      '/customers/me/addresses'
    );
    if (Array.isArray(response.data)) {
      return response.data;
    }
    return response.data?.data || [];
  },

  createAddress: async (
    payload: CreateCustomerAddressDto
  ): Promise<CustomerAddressDto> => {
    const response = await apiClient.post<
      ApiResponse<CustomerAddressDto> | CustomerAddressDto
    >('/customers/me/addresses', payload);
    if ('data' in response.data && response.data.data) {
      return response.data.data;
    }
    return response.data as CustomerAddressDto;
  },

  initiateCheckout: async (
    payload: InitiateCheckoutDto
  ): Promise<CheckoutResponseDto> => {
    try {
      const response = await apiClient.post<CheckoutResponseDto>(
        '/checkout',
        payload
      );
      return response.data;
    } catch (err: any) {
      if (
        err.response?.status === 404 ||
        err.status === 404 ||
        err.message?.includes('404') ||
        err.message?.includes('Cannot POST')
      ) {
        const fallback = await apiClient.post<CheckoutResponseDto>(
          '/orders/checkout',
          payload
        );
        return fallback.data;
      }
      throw err;
    }
  },
};

// Aliases for convenience matching user request
export const fetchAddresses = checkoutApi.fetchAddresses;
export const createAddress = checkoutApi.createAddress;
export const initiateCheckout = checkoutApi.initiateCheckout;

// React Query Hooks
export function useAddresses(enabled: boolean = true) {
  return useQuery({
    queryKey: CHECKOUT_QUERY_KEYS.addresses,
    queryFn: checkoutApi.fetchAddresses,
    enabled,
  });
}

export function useCreateAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: checkoutApi.createAddress,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CHECKOUT_QUERY_KEYS.addresses });
    },
  });
}

export function useInitiateCheckout() {
  return useMutation({
    mutationFn: checkoutApi.initiateCheckout,
  });
}
