import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient } from '@tanstack/react-query';
import { onlineManager } from '@tanstack/react-query';
import { ProductImage } from '@/components/ProductImage';
import { OfflineBanner } from '@/components/OfflineBanner';
import { NetworkProvider, useNetworkStatus } from '@/context/NetworkContext';
import {
  persistQueryCache,
  restoreQueryCache,
  clearQueryCacheStorage,
  QUERY_CACHE_STORAGE_KEY,
} from '@/services/queryCacheSync';
import { storage } from '@/services/storage';
import { colors, productImage } from '@/constants/tokens';
import { Text, Button, View } from 'react-native';

describe('Phase 7: Performance Polish, Offline Caching & Production Readiness', () => {
  beforeEach(async () => {
    await clearQueryCacheStorage();
    onlineManager.setOnline(true);
  });

  describe('1. Apparel Image Caching & Memory Polish (<ProductImage />)', () => {
    test('enforces strict 3:4 vertical aspect ratio and warm cream canvas background', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <ProductImage
            uri="https://example.com/artisan-kurta.jpg"
            alt="Handloom Silk Kurta"
          />
        );
      });
      const json = tree!.toJSON() as any;

      expect(json).toBeDefined();
      const flatStyle = Array.isArray(json.props.style)
        ? Object.assign({}, ...json.props.style.filter(Boolean))
        : json.props.style;

      // Strict 3:4 vertical ratio per Design System Direction D
      expect(flatStyle.aspectRatio).toBe(productImage.aspectRatio); // 3 / 4 (0.75)
      expect(flatStyle.backgroundColor).toBe(colors.canvas); // #FAF7F2
    });

    test('passes memory-disk cachePolicy and transition to expo-image component', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <ProductImage
            uri="https://example.com/artisan-kurta.jpg"
            cachePolicy="memory-disk"
            transition={200}
          />
        );
      });
      const root = tree!.root;
      const expoImage = root.findByProps({ testID: 'expo-image' });

      expect(expoImage).toBeDefined();
      expect(expoImage.props.cachePolicy).toBe('memory-disk');
      expect(expoImage.props.transition).toBe(200);
      expect(expoImage.props.contentFit).toBe(productImage.resizeMode);
    });

    test('renders warm cream placeholder when uri is null or absent', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<ProductImage uri={null} />);
      });
      const root = tree!.root;
      const placeholder = root.findByProps({ testID: 'product-image-placeholder' });
      expect(placeholder).toBeDefined();
    });
  });

  describe('2. Offline Status Banner (<OfflineBanner />)', () => {
    test('displays reassuring offline message when offline', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <NetworkProvider initialOffline={true}>
            <OfflineBanner />
          </NetworkProvider>
        );
      });
      const root = tree!.root;
      const banner = root.findByProps({ testID: 'offline-banner' });
      expect(banner).toBeDefined();

      const text = root.findByProps({ testID: 'offline-banner-text' });
      expect(text.props.children).toBe(
        'You are browsing offline — showing saved artisan collections'
      );
    });

    test('remains hidden when device is online', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <NetworkProvider initialOffline={false}>
            <OfflineBanner />
          </NetworkProvider>
        );
      });
      const json = tree!.toJSON();
      expect(json).toBeNull();
    });

    test('forceShow prop displays banner regardless of online state for previews', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <NetworkProvider initialOffline={false}>
            <OfflineBanner forceShow={true} />
          </NetworkProvider>
        );
      });
      const root = tree!.root;
      const banner = root.findByProps({ testID: 'offline-banner' });
      expect(banner).toBeDefined();
    });
  });

  describe('3. Network State Management & TanStack onlineManager Sync', () => {
    const NetworkConsumer = () => {
      const { isOffline, setOfflineStatus } = useNetworkStatus();
      return (
        <View>
          <Text testID="offline-status">{isOffline ? 'OFFLINE' : 'ONLINE'}</Text>
          <Button
            testID="toggle-btn"
            title="Toggle"
            onPress={() => setOfflineStatus(!isOffline)}
          />
        </View>
      );
    };

    test('toggling offline state updates context and synchronizes TanStack onlineManager', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <NetworkProvider initialOffline={false}>
            <NetworkConsumer />
          </NetworkProvider>
        );
      });
      const root = tree!.root;
      const statusText = root.findByProps({ testID: 'offline-status' });
      expect(statusText.props.children).toBe('ONLINE');
      expect(onlineManager.isOnline()).toBe(true);

      const toggleBtn = root.findByProps({ testID: 'toggle-btn' });
      act(() => {
        toggleBtn.props.onPress();
      });

      expect(statusText.props.children).toBe('OFFLINE');
      expect(onlineManager.isOnline()).toBe(false);

      act(() => {
        toggleBtn.props.onPress();
      });

      expect(statusText.props.children).toBe('ONLINE');
      expect(onlineManager.isOnline()).toBe(true);

      act(() => {
        tree.unmount();
      });
    });
  });

  describe('4. Query Cache Persistence & Offline Hydration', () => {
    test('persists successful queries to storage and restores them into a new QueryClient', async () => {
      const testClient = new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 0,
            retry: false,
          },
        },
      });

      // Seed a successful query
      testClient.setQueryData(['test-products'], {
        items: [{ id: 'prod-1', title: 'Banarasi Silk Kurta', price: 1499 }],
      });

      await persistQueryCache(testClient, 'v1');

      // Verify serialized state in storage
      const stored = await storage.getItem(QUERY_CACHE_STORAGE_KEY);
      expect(stored).not.toBeNull();
      const parsed = JSON.parse(stored!);
      expect(parsed.buster).toBe('v1');
      expect(parsed.clientState.queries.length).toBeGreaterThan(0);

      // Restore into a completely fresh QueryClient
      const freshClient = new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 0,
            retry: false,
          },
        },
      });
      expect(freshClient.getQueryData(['test-products'])).toBeUndefined();

      const restored = await restoreQueryCache(freshClient, 'v1');
      expect(restored).toBe(true);

      const data = freshClient.getQueryData<any>(['test-products']);
      expect(data).toBeDefined();
      expect(data.items[0].title).toBe('Banarasi Silk Kurta');

      testClient.clear();
      freshClient.clear();
    });

    test('discards outdated or mismatched buster query cache', async () => {
      const testClient = new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 0,
            retry: false,
          },
        },
      });
      testClient.setQueryData(['test-categories'], ['Men', 'Women', 'Kids']);
      await persistQueryCache(testClient, 'v1');

      // Attempt restore with mismatched buster version 'v2'
      const freshClient = new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 0,
            retry: false,
          },
        },
      });
      const restored = await restoreQueryCache(freshClient, 'v2');
      expect(restored).toBe(false);
      expect(freshClient.getQueryData(['test-categories'])).toBeUndefined();

      testClient.clear();
      freshClient.clear();
    });
  });
});

