import { apiClient } from './client';
import {
  ApiResponse,
  CreateReturnRequestDto,
  CustomerShipReturnDto,
  ReturnRequestDto,
  ReturnRequestStatus,
} from './types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { storage } from '@/services/storage';

export * from './types';

export const RETURN_QUERY_KEYS = {
  returns: ['customer-returns'] as const,
  returnDetail: (id: string) => ['customer-returns', id] as const,
};

export const returnsApi = {
  createReturnRequest: async ({
    orderId,
    orderItemId,
    payload,
    itemSnapshot,
  }: {
    orderId: string;
    orderItemId: string;
    payload: CreateReturnRequestDto;
    itemSnapshot?: any;
  }): Promise<{ success: boolean; data: ReturnRequestDto; message?: string }> => {
    try {
      const response = await apiClient.post<ApiResponse<ReturnRequestDto>>(
        `/orders/${orderId}/items/${orderItemId}/returns`,
        payload
      );
      const returnData = response.data?.data || (response.data as any);
      
      // Update local storage representation
      await storage.addReturnRequest(returnData);
      await storage.updateLocalItemReturn(orderId, orderItemId, returnData);

      return {
        success: true,
        data: returnData,
        message: response.data?.message || 'Return request submitted successfully',
      };
    } catch (err: any) {
      // Local/offline demo fallback
      const returnId = `ret-${Date.now()}`;
      const mockReturn: ReturnRequestDto = {
        id: returnId,
        orderId,
        orderItemId,
        returnQuantity: payload.returnQuantity || 1,
        reason: payload.reason,
        reasonCategory: payload.reasonCategory || 'SIZE_FIT_ISSUE',
        faultClassification: payload.faultClassification || 'CUSTOMER_FAULT',
        status: ReturnRequestStatus.REQUESTED,
        customerComments: payload.customerComments,
        photoUrls: payload.photoUrls || [],
        createdAt: new Date().toISOString(),
        orderItem: itemSnapshot,
      };

      await storage.addReturnRequest(mockReturn);
      await storage.updateLocalItemReturn(orderId, orderItemId, mockReturn);

      if (!err.response) {
        return {
          success: true,
          data: mockReturn,
          message: 'Return request submitted (saved locally)',
        };
      }
      throw err;
    }
  },

  shipReturn: async ({
    returnRequestId,
    payload,
  }: {
    returnRequestId: string;
    payload: CustomerShipReturnDto;
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await apiClient.post<ApiResponse<any>>(
        `/returns/${returnRequestId}/ship`,
        payload
      );

      await storage.updateReturnRequest(returnRequestId, {
        status: ReturnRequestStatus.IN_TRANSIT,
        courierName: payload.courierName,
        trackingNumber: payload.trackingNumber,
        shippedAt: new Date().toISOString(),
      });

      return {
        success: true,
        message: response.data?.message || 'Return parcel dispatched successfully',
      };
    } catch (err: any) {
      // Fallback for local demo
      await storage.updateReturnRequest(returnRequestId, {
        status: ReturnRequestStatus.IN_TRANSIT,
        courierName: payload.courierName,
        trackingNumber: payload.trackingNumber,
        shippedAt: new Date().toISOString(),
      });

      if (!err.response) {
        return {
          success: true,
          message: 'Return parcel marked as dispatched',
        };
      }
      throw err;
    }
  },

  fetchCustomerReturns: async (query?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<ReturnRequestDto[]> => {
    try {
      const response = await apiClient.get<ApiResponse<ReturnRequestDto[]> | ReturnRequestDto[]>(
        '/returns',
        { params: query }
      );
      let apiReturns: ReturnRequestDto[] = [];
      if (Array.isArray(response.data)) {
        apiReturns = response.data;
      } else if (response.data && Array.isArray((response.data as any).data)) {
        apiReturns = (response.data as any).data;
      }

      // Merge with local storage returns
      const localReturns = (await storage.getReturnRequests<ReturnRequestDto[]>()) || [];
      const combined = [...apiReturns];
      for (const local of localReturns) {
        if (!combined.some((r) => r.id === local.id)) {
          combined.push(local);
        }
      }
      return combined;
    } catch {
      return (await storage.getReturnRequests<ReturnRequestDto[]>()) || [];
    }
  },

  fetchReturnById: async (returnRequestId: string): Promise<ReturnRequestDto> => {
    try {
      const response = await apiClient.get<ApiResponse<ReturnRequestDto> | ReturnRequestDto>(
        `/returns/${returnRequestId}`
      );
      if ('data' in response.data && response.data.data) {
        return response.data.data;
      }
      return response.data as ReturnRequestDto;
    } catch (err: any) {
      const localReturns = (await storage.getReturnRequests<ReturnRequestDto[]>()) || [];
      const found = localReturns.find((r) => r.id === returnRequestId);
      if (found) return found;
      throw err;
    }
  },
};

// React Query Hooks
export function useCreateReturnRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: returnsApi.createReturnRequest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: RETURN_QUERY_KEYS.returns });
    },
  });
}

export function useShipReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: returnsApi.shipReturn,
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: RETURN_QUERY_KEYS.returns });
      qc.invalidateQueries({ queryKey: RETURN_QUERY_KEYS.returnDetail(variables.returnRequestId) });
    },
  });
}

export function useCustomerReturns(
  query?: { page?: number; limit?: number; status?: string },
  enabled: boolean = true
) {
  return useQuery({
    queryKey: [...RETURN_QUERY_KEYS.returns, query],
    queryFn: () => returnsApi.fetchCustomerReturns(query),
    enabled,
  });
}

export function useCustomerReturn(returnRequestId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: RETURN_QUERY_KEYS.returnDetail(returnRequestId),
    queryFn: () => returnsApi.fetchReturnById(returnRequestId),
    enabled: enabled && !!returnRequestId,
  });
}
