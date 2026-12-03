import { QueryClient } from '@tanstack/react-query';
import { persistQueryCache } from '@/services/queryCacheSync';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 60 * 24, // 24 hours for offline browsing
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true, // Automatically revalidate when back online
    },
    mutations: {
      retry: 0,
    },
  },
});

// Debounced auto-persist query cache subscriber for runtime environments
let persistDebounceTimer: ReturnType<typeof setTimeout> | null = null;

if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'test') {
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.query.state.status === 'success') {
      if (persistDebounceTimer) {
        clearTimeout(persistDebounceTimer);
      }
      persistDebounceTimer = setTimeout(() => {
        persistQueryCache(queryClient);
      }, 1000);
    }
  });
}

