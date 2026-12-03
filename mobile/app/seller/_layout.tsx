import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { useSeller } from '@/context/SellerContext';

export function MerchantHeader() {
  const router = useRouter();
  const { sellerProfile, isApprovedSeller, sellerStatus, switchWorkspace } = useSeller();

  const handleSwitchToCustomer = async () => {
    await switchWorkspace('CUSTOMER');
    router.replace('/(tabs)');
  };

  const getStatusBadge = () => {
    if (isApprovedSeller) {
      return <Badge variant="verified" size="sm" label="Verified Merchant" />;
    }
    if (sellerStatus === 'PENDING_APPROVAL') {
      return <Badge variant="warning" size="sm" label="Under Review" />;
    }
    if (sellerStatus === 'REJECTED') {
      return <Badge variant="error" size="sm" label="KYC Rejected" />;
    }
    return <Badge variant="neutral" size="sm" label="Artisan Seller" />;
  };

  return (
    <SafeAreaView edges={['top']} style={styles.headerSafeArea}>
      <View style={styles.headerContainer} testID="merchant-workspace-header">
        <View style={styles.brandRow}>
          <View style={styles.shopAvatar}>
            <Ionicons name="storefront" size={18} color={colors.brand.primary} />
          </View>
          <View style={styles.shopMeta}>
            <View style={styles.shopNameRow}>
              <Text style={styles.shopName} numberOfLines={1}>
                {sellerProfile?.displayName || 'Artisan Workshop'}
              </Text>
              {getStatusBadge()}
            </View>
            <Text style={styles.subtext}>
              {sellerProfile?.businessName || 'Artisan Seller Workspace'}
            </Text>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.switchButton,
            pressed && styles.switchButtonPressed,
          ]}
          onPress={handleSwitchToCustomer}
          testID="switch-to-customer-button"
          accessibilityRole="button"
          accessibilityLabel="Switch to Customer Store"
        >
          <Ionicons name="swap-horizontal" size={16} color={colors.brand.primary} />
          <Text style={styles.switchButtonText}>Customer Store</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export default function SellerLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;
  const tabHeight = 60 + bottomInset;
  const paddingBottom = bottomInset > 0 ? bottomInset : 8;

  return (
    <View style={styles.container}>
      <MerchantHeader />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.brand.primary,
          tabBarInactiveTintColor: colors.text.secondary,
          tabBarStyle: [
            styles.tabBar,
            {
              height: tabHeight,
              paddingBottom,
            },
          ],
          tabBarLabelStyle: styles.tabBarLabel,
          tabBarItemStyle: styles.tabBarItem,
        }}
      >
        <Tabs.Screen
          name="orders"
          options={{
            title: 'Orders',
            tabBarLabel: 'Orders',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'cube' : 'cube-outline'}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="catalog"
          options={{
            title: 'Catalog',
            tabBarLabel: 'Catalog',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'shirt' : 'shirt-outline'}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="earnings"
          options={{
            title: 'Earnings',
            tabBarLabel: 'Earnings',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'wallet' : 'wallet-outline'}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="store"
          options={{
            title: 'Store',
            tabBarLabel: 'Store',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'storefront' : 'storefront-outline'}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        {/* Hidden screens inside seller stack (not bottom tabs) */}
        <Tabs.Screen
          name="onboard"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="returns"
          options={{
            href: null,
            headerShown: false,
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  headerSafeArea: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shopAvatar: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: colors.brand.light,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopMeta: {
    flex: 1,
  },
  shopNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  shopName: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
    maxWidth: 150,
  },
  subtext: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 1,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: colors.brand.subtle,
    borderWidth: 1,
    borderColor: colors.brand.light,
    borderRadius: 20,
  },
  switchButtonPressed: {
    opacity: 0.8,
    backgroundColor: colors.brand.light,
  },
  switchButtonText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.brand.primary,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    elevation: 8,
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    paddingTop: 8,
  },
  tabBarItem: {
    paddingVertical: 2,
  },
  tabBarLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
    marginTop: 2,
  },
});
