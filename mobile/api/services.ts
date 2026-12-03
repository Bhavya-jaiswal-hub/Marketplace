import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from './client';
import {
  ApiResponse,
  ProductDto,
  CategoryDto,
  CartResponseDto,
} from './types';

export interface ProductFilterParams {
  categoryId?: string;
  subcategoryId?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

// Service calls
export const productApi = {
  getProducts: async (params?: ProductFilterParams): Promise<ProductDto[]> => {
    const response = await apiClient.get<
      ApiResponse<{ items?: ProductDto[]; products?: ProductDto[] } | ProductDto[]> | ProductDto[]
    >('/products', { params });
    const raw = response.data as any;
    if (Array.isArray(raw)) {
      return raw;
    }
    if (Array.isArray(raw?.data?.items)) {
      return raw.data.items;
    }
    if (Array.isArray(raw?.data?.products)) {
      return raw.data.products;
    }
    if (Array.isArray(raw?.data)) {
      return raw.data;
    }
    return [];
  },

  getProductById: async (id: string): Promise<ProductDto> => {
    const response = await apiClient.get<ApiResponse<{ product?: ProductDto } | ProductDto> | ProductDto>(
      `/products/${id}`
    );
    const raw = response.data as any;
    if (raw?.data?.product) {
      return raw.data.product;
    }
    if (raw?.data) {
      return raw.data;
    }
    return raw as ProductDto;
  },

  getCategories: async (): Promise<CategoryDto[]> => {
    const response = await apiClient.get<
      ApiResponse<{ categories?: CategoryDto[] } | CategoryDto[]> | CategoryDto[]
    >('/categories');
    const raw = response.data as any;
    if (Array.isArray(raw)) {
      return raw;
    }
    if (Array.isArray(raw?.data?.categories)) {
      return raw.data.categories;
    }
    if (Array.isArray(raw?.data)) {
      return raw.data;
    }
    return [];
  },

  getCart: async (): Promise<CartResponseDto | null> => {
    try {
      const response = await apiClient.get<ApiResponse<CartResponseDto>>(
        '/cart'
      );
      return response.data.data || null;
    } catch {
      return null;
    }
  },

  addToCart: async (payload: { variantId: string; quantity: number }) => {
    const response = await apiClient.post<ApiResponse<unknown>>(
      '/cart/items',
      payload
    );
    return response.data;
  },
};

// React Query Hooks
export const QUERY_KEYS = {
  products: ['products'] as const,
  product: (id: string) => ['products', id] as const,
  categories: ['categories'] as const,
  cart: ['cart'] as const,
};

export function useProducts(params?: ProductFilterParams) {
  return useQuery({
    queryKey: [...QUERY_KEYS.products, params],
    queryFn: () => productApi.getProducts(params),
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.product(id),
    queryFn: () => productApi.getProductById(id),
    enabled: Boolean(id),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: QUERY_KEYS.categories,
    queryFn: productApi.getCategories,
  });
}

export function useCart() {
  return useQuery({
    queryKey: QUERY_KEYS.cart,
    queryFn: productApi.getCart,
  });
}

export function useAddToCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: productApi.addToCart,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.cart });
    },
  });
}
