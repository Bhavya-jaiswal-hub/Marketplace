import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { SellerKycDraft } from '@/api/types';

const ACCESS_TOKEN_KEY = 'marketplace_access_token';
const REFRESH_TOKEN_KEY = 'marketplace_refresh_token';
const USER_DATA_KEY = 'marketplace_user_data';
const CART_STORAGE_KEY = 'marketplace_cart_items_v2';
const ORDERS_STORAGE_KEY = 'marketplace_customer_orders_v1';
const RETURNS_STORAGE_KEY = 'marketplace_customer_returns_v1';
const ACTIVE_WORKSPACE_KEY = 'marketplace_active_workspace_v1';
const SELLER_KYC_DRAFT_KEY = 'marketplace_seller_kyc_draft_v1';

// In-memory fallback for unit tests and environments where SecureStore isn't native
const memoryFallback = new Map<string, string>();

async function isSecureStoreAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

export const storage = {
  async setItem(key: string, value: string): Promise<void> {
    const available = await isSecureStoreAvailable();
    if (available) {
      await SecureStore.setItemAsync(key, value);
    } else {
      memoryFallback.set(key, value);
    }
  },

  async getItem(key: string): Promise<string | null> {
    const available = await isSecureStoreAvailable();
    if (available) {
      return await SecureStore.getItemAsync(key);
    }
    return memoryFallback.get(key) || null;
  },

  async removeItem(key: string): Promise<void> {
    const available = await isSecureStoreAvailable();
    if (available) {
      await SecureStore.deleteItemAsync(key);
    } else {
      memoryFallback.delete(key);
    }
  },

  // Specialized Auth Helpers
  async saveTokens(accessToken: string, refreshToken?: string): Promise<void> {
    await this.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) {
      await this.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  },

  async getAccessToken(): Promise<string | null> {
    return await this.getItem(ACCESS_TOKEN_KEY);
  },

  async getRefreshToken(): Promise<string | null> {
    return await this.getItem(REFRESH_TOKEN_KEY);
  },

  async saveUser(user: Record<string, unknown>): Promise<void> {
    await this.setItem(USER_DATA_KEY, JSON.stringify(user));
  },

  async getUser<T = Record<string, unknown>>(): Promise<T | null> {
    const data = await this.getItem(USER_DATA_KEY);
    if (!data) return null;
    try {
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    await this.removeItem(ACCESS_TOKEN_KEY);
    await this.removeItem(REFRESH_TOKEN_KEY);
    await this.removeItem(USER_DATA_KEY);
  },

  // Dedicated Cart Persistence Helpers
  async saveCart(items: unknown[]): Promise<void> {
    await this.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  },

  async getCart<T = unknown[]>(): Promise<T | null> {
    const raw = await this.getItem(CART_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T) : null;
    } catch {
      return null;
    }
  },

  async clearCart(): Promise<void> {
    await this.removeItem(CART_STORAGE_KEY);
  },

  async clearLegacyCartData(): Promise<void> {
    await this.removeItem('marketplace_cart_items');
    await this.removeItem('marketplace_cart_items_v1');
    await this.removeItem('cart_items');
    await this.removeItem('cart');
  },

  // Dedicated Orders Persistence Helpers
  async saveOrders(orders: unknown[]): Promise<void> {
    await this.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  },

  async getOrders<T = unknown[]>(): Promise<T | null> {
    const raw = await this.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T) : null;
    } catch {
      return null;
    }
  },

  async addOrder(order: any): Promise<void> {
    const existing = (await this.getOrders<any[]>()) || [];
    const updated = [order, ...existing.filter((o) => o.id !== order.id && o.orderNumber !== order.orderNumber)];
    await this.saveOrders(updated);
  },

  async updateLocalOrderStatus(
    orderId: string,
    orderItemIds: string[] | undefined,
    newStatus: string,
    reason?: string
  ): Promise<void> {
    const existing = (await this.getOrders<any[]>()) || [];
    const updated = existing.map((order) => {
      if (order.id === orderId || order.orderNumber === orderId) {
        const updatedItems = (order.orderItems || []).map((item: any) => {
          if (!orderItemIds || orderItemIds.length === 0 || orderItemIds.includes(item.id)) {
            return {
              ...item,
              status: newStatus,
              cancelledAt: new Date().toISOString(),
              cancellationReason: reason || item.cancellationReason,
            };
          }
          return item;
        });

        const allCancelled = updatedItems.every((i: any) => i.status === 'CANCELLED');
        return {
          ...order,
          orderStatus: allCancelled ? 'CANCELLED' : order.orderStatus,
          orderItems: updatedItems,
        };
      }
      return order;
    });
    await this.saveOrders(updated);
  },

  // Dedicated Returns Persistence Helpers
  async saveReturnRequests(returns: unknown[]): Promise<void> {
    await this.setItem(RETURNS_STORAGE_KEY, JSON.stringify(returns));
  },

  async getReturnRequests<T = unknown[]>(): Promise<T | null> {
    const raw = await this.getItem(RETURNS_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T) : null;
    } catch {
      return null;
    }
  },

  async addReturnRequest(returnReq: any): Promise<void> {
    const existing = (await this.getReturnRequests<any[]>()) || [];
    const updated = [returnReq, ...existing.filter((r) => r.id !== returnReq.id)];
    await this.saveReturnRequests(updated);
  },

  async updateReturnRequest(returnRequestId: string, updates: Partial<any>): Promise<void> {
    const existing = (await this.getReturnRequests<any[]>()) || [];
    const updated = existing.map((r) => {
      if (r.id === returnRequestId) {
        return { ...r, ...updates, updatedAt: new Date().toISOString() };
      }
      return r;
    });
    await this.saveReturnRequests(updated);
  },

  async updateLocalItemDispute(
    orderId: string,
    orderItemId: string,
    reason: string,
    notes?: string
  ): Promise<void> {
    const existing = (await this.getOrders<any[]>()) || [];
    const updated = existing.map((order) => {
      if (order.id === orderId || order.orderNumber === orderId) {
        const updatedItems = (order.orderItems || []).map((item: any) => {
          if (item.id === orderItemId) {
            return {
              ...item,
              status: 'NOT_RECEIVED_UNDER_DISPUTE',
              disputeStatus: 'OPEN',
              notReceivedReportedAt: new Date().toISOString(),
              disputeReason: reason,
              disputeNotes: notes,
            };
          }
          return item;
        });

        return {
          ...order,
          orderStatus: 'UNDER_DISPUTE',
          orderItems: updatedItems,
        };
      }
      return order;
    });
    await this.saveOrders(updated);
  },

  async updateLocalItemReturn(
    orderId: string,
    orderItemId: string,
    returnRequest: any
  ): Promise<void> {
    const existing = (await this.getOrders<any[]>()) || [];
    const updated = existing.map((order) => {
      if (order.id === orderId || order.orderNumber === orderId) {
        const updatedItems = (order.orderItems || []).map((item: any) => {
          if (item.id === orderItemId) {
            const existingReturns = item.returnRequests || [];
            return {
              ...item,
              returnRequestId: returnRequest.id,
              returnStatus: returnRequest.status,
              returnRequests: [returnRequest, ...existingReturns.filter((r: any) => r.id !== returnRequest.id)],
            };
          }
          return item;
        });

        return {
          ...order,
          orderItems: updatedItems,
        };
      }
      return order;
    });
    await this.saveOrders(updated);
  },

  // Dedicated Workspace Persistence Helpers
  async saveActiveWorkspace(workspace: 'CUSTOMER' | 'SELLER'): Promise<void> {
    await this.setItem(ACTIVE_WORKSPACE_KEY, workspace);
  },

  async getActiveWorkspace(): Promise<'CUSTOMER' | 'SELLER' | null> {
    const raw = await this.getItem(ACTIVE_WORKSPACE_KEY);
    if (raw === 'CUSTOMER' || raw === 'SELLER') {
      return raw;
    }
    return null;
  },

  async clearActiveWorkspace(): Promise<void> {
    await this.removeItem(ACTIVE_WORKSPACE_KEY);
  },

  // Dedicated Seller KYC Draft Persistence Helpers
  async saveKycDraft(draft: SellerKycDraft): Promise<void> {
    await this.setItem(SELLER_KYC_DRAFT_KEY, JSON.stringify(draft));
  },

  async getKycDraft(): Promise<SellerKycDraft | null> {
    const raw = await this.getItem(SELLER_KYC_DRAFT_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SellerKycDraft;
    } catch {
      return null;
    }
  },

  async clearKycDraft(): Promise<void> {
    await this.removeItem(SELLER_KYC_DRAFT_KEY);
  },
};

