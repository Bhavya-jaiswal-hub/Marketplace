import { apiClient } from './client';
import {
  ApiResponse,
  OrderDto,
  OrderItemDto,
  CancelOrderDto,
  ReportNotReceivedDto,
} from './types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { storage } from '@/services/storage';

export * from './types';

export const ORDER_QUERY_KEYS = {
  orders: ['customer-orders'] as const,
  order: (id: string) => ['customer-orders', id] as const,
};

export const ordersApi = {
  fetchOrders: async (): Promise<OrderDto[]> => {
    try {
      const response = await apiClient.get<ApiResponse<OrderDto[]> | OrderDto[]>('/orders');
      let apiOrders: OrderDto[] = [];
      if (Array.isArray(response.data)) {
        apiOrders = response.data;
      } else if (response.data && Array.isArray((response.data as any).data)) {
        apiOrders = (response.data as any).data;
      }
      // Merge with any offline/local orders
      const localOrders = (await storage.getOrders<OrderDto[]>()) || [];
      const combined = [...apiOrders];
      for (const local of localOrders) {
        if (!combined.some((o) => o.id === local.id || o.orderNumber === local.orderNumber)) {
          combined.push(local);
        }
      }
      return combined;
    } catch {
      // Fallback to local offline orders if network/backend is unreachable
      return (await storage.getOrders<OrderDto[]>()) || [];
    }
  },

  fetchOrderById: async (orderId: string): Promise<OrderDto> => {
    try {
      const response = await apiClient.get<ApiResponse<OrderDto> | OrderDto>(`/orders/${orderId}`);
      if ('data' in response.data && response.data.data) {
        return response.data.data;
      }
      return response.data as OrderDto;
    } catch (err: any) {
      // Check local storage fallback for offline/simulated orders
      const localOrders = (await storage.getOrders<OrderDto[]>()) || [];
      const found = localOrders.find((o) => o.id === orderId || o.orderNumber === orderId);
      if (found) return found;
      throw err;
    }
  },

  cancelOrder: async ({
    orderId,
    reason,
    orderItemIds,
  }: {
    orderId: string;
    reason: string;
    orderItemIds?: string[];
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await apiClient.post<ApiResponse<any>>(`/orders/${orderId}/cancel`, {
        reason,
        orderItemIds,
      });
      // Also update local storage if present
      await storage.updateLocalOrderStatus(orderId, orderItemIds, 'CANCELLED', reason);
      return { success: true, message: response.data?.message || 'Cancelled successfully' };
    } catch (err: any) {
      // If offline/local order, update local state directly
      const localOrders = (await storage.getOrders<OrderDto[]>()) || [];
      const isLocal = localOrders.some((o) => o.id === orderId || o.orderNumber === orderId);
      if (isLocal || !err.response) {
        await storage.updateLocalOrderStatus(orderId, orderItemIds, 'CANCELLED', reason);
        return { success: true, message: 'Item cancelled successfully' };
      }
      throw err;
    }
  },

  reportNotReceived: async ({
    orderId,
    orderItemId,
    payload,
  }: {
    orderId: string;
    orderItemId: string;
    payload: ReportNotReceivedDto;
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await apiClient.post<ApiResponse<any>>(
        `/orders/${orderId}/items/${orderItemId}/not-received`,
        payload
      );
      await storage.updateLocalItemDispute(orderId, orderItemId, payload.reason, payload.notes);
      return {
        success: true,
        message: response.data?.message || 'Dispute submitted successfully to Super Admin',
      };
    } catch (err: any) {
      // Local/offline demo fallback
      await storage.updateLocalItemDispute(orderId, orderItemId, payload.reason, payload.notes);
      if (!err.response) {
        return {
          success: true,
          message: 'Dispute registered (saved locally)',
        };
      }
      throw err;
    }
  },
};

// React Query Hooks
export function useOrders(enabled: boolean = true) {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.orders,
    queryFn: ordersApi.fetchOrders,
    enabled,
  });
}

export function useOrder(orderId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.order(orderId),
    queryFn: () => ordersApi.fetchOrderById(orderId),
    enabled: Boolean(orderId) && enabled,
  });
}

export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ordersApi.cancelOrder,
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.orders });
      qc.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.order(variables.orderId) });
    },
  });
}

export function useReportNotReceived() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ordersApi.reportNotReceived,
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.orders });
      qc.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.order(variables.orderId) });
    },
  });
}
