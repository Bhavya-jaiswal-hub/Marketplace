import React from 'react';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/tokens';
import { useCart } from '@/context/CartContext';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { totalItemsCount } = useCart();

  // Dynamic bottom padding:
  // - Android 3-button navigation: insets.bottom is typically ~48px
  // - Android gesture navigation: insets.bottom is typically ~16-24px
  // - iOS Home indicator: insets.bottom is typically ~34px
  // - Hardware buttons / no inset: insets.bottom is 0
  const bottomInset = insets.bottom;
  const tabHeight = 60 + bottomInset;
  const paddingBottom = bottomInset > 0 ? bottomInset : 8;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.brand.primary, // Terracotta (#C4593E)
        tabBarInactiveTintColor: colors.text.secondary, // Sandstone Taupe (#6A635B)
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
        name="index"
        options={{
          title: 'Shop',
          tabBarLabel: 'Shop',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'storefront' : 'storefront-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Categories',
          tabBarLabel: 'Categories',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'grid' : 'grid-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="wishlist"
        options={{
          title: 'Wishlist',
          tabBarLabel: 'Wishlist',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'heart' : 'heart-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="bag"
        options={{
          title: 'Bag',
          tabBarLabel: 'Bag',
          tabBarBadge: totalItemsCount > 0 ? totalItemsCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.brand.primary,
            fontSize: 10,
            lineHeight: 13,
          },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'bag-handle' : 'bag-handle-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface, // Clean white surface
    borderTopWidth: 1,
    borderTopColor: colors.border,   // Natural linen 1px hairline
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
