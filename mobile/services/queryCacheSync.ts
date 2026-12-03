import { QueryClient, dehydrate, hydrate, DehydratedState } from '@tanstack/react-query';
import { storage } from '@/services/storage';

export const QUERY_CACHE_STORAGE_KEY = 'marketplace_query_cache_v1';
export const MAX_CACHE_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface PersistedCachePayload {
  timestamp: number;
  buster: string;
  clientState: DehydratedState;
}

/**
 * Persists the current QueryClient dehydrated state into local storage.
 * Only successfully fetched queries are cached to prevent storing error states.
 */
export async function persistQueryCache(
  client: QueryClient,
  buster = 'v1'
): Promise<void> {
  try {
    const clientState = dehydrate(client, {
      shouldDehydrateQuery: (query) => {
        return query.state.status === 'success';
      },
    });

    // Skip empty query states
    if (!clientState.queries || clientState.queries.length === 0) {
      return;
    }

    const payload: PersistedCachePayload = {
      timestamp: Date.now(),
      buster,
      clientState,
    };

    await storage.setItem(QUERY_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
      console.warn('[queryCacheSync] Failed to persist query cache:', err);
    }
  }
}

/**
 * Restores query cache state from local storage and hydrates the QueryClient.
 * Validates timestamp and buster version to prevent stale cache invalidation.
 */
export async function restoreQueryCache(
  client: QueryClient,
  buster = 'v1'
): Promise<boolean> {
  try {
    const raw = await storage.getItem(QUERY_CACHE_STORAGE_KEY);
    if (!raw) return false;

    const payload: PersistedCachePayload = JSON.parse(raw);
    if (!payload || payload.buster !== buster) {
      await storage.removeItem(QUERY_CACHE_STORAGE_KEY);
      return false;
    }

    if (Date.now() - payload.timestamp > MAX_CACHE_AGE_MS) {
      await storage.removeItem(QUERY_CACHE_STORAGE_KEY);
      return false;
    }

    hydrate(client, payload.clientState);
    return true;
  } catch (err) {
    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
      console.warn('[queryCacheSync] Failed to restore query cache:', err);
    }
    return false;
  }
}

/**
 * Clears the persistent query cache from local storage.
 */
export async function clearQueryCacheStorage(): Promise<void> {
  await storage.removeItem(QUERY_CACHE_STORAGE_KEY);
}
