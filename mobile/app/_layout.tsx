import '../global.css';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { useLoadedFonts } from '@/hooks/use-loaded-fonts';
import { queryClient } from '@/api/query-client';
import { restoreQueryCache } from '@/services/queryCacheSync';
import { AuthProvider } from '@/context/AuthContext';
import { SellerProvider } from '@/context/SellerContext';
import { CartProvider } from '@/context/CartContext';
import { NetworkProvider } from '@/context/NetworkContext';
import { AuthModal } from '@/components/AuthModal';
import { OfflineBanner } from '@/components/OfflineBanner';
import { colors } from '@/constants/tokens';

export default function RootLayout() {
  const { fontsLoaded, fontError } = useLoadedFonts();

  useEffect(() => {
    restoreQueryCache(queryClient);
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SellerProvider>
          <CartProvider>
            <NetworkProvider>
              <SafeAreaProvider>
                <StatusBar style="dark" />
                <OfflineBanner />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.canvas },
                    animation: 'slide_from_right',
                  }}
                >
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen name="seller" options={{ headerShown: false }} />
                  <Stack.Screen name="seller-product-edit" options={{ headerShown: false }} />
            <Stack.Screen
              name="products/[id]"
              options={{
                headerShown: false,
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen
              name="checkout/index"
              options={{
                headerShown: false,
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="orders/index"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="orders/[id]"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="returns/index"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="returns/[id]"
              options={{
                headerShown: false,
              }}
            />
          </Stack>
              <AuthModal />
            </SafeAreaProvider>
          </NetworkProvider>
        </CartProvider>
      </SellerProvider>
    </AuthProvider>
  </QueryClientProvider>
  );
}
