import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { useOrders, OrderDto, OrderStatus } from '@/api/orders';

type FilterTab = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED';

export default function OrderHistoryScreen() {
  const router = useRouter();
  const { data: orders = [], isLoading, refetch } = useOrders();
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch().catch(() => {});
    setRefreshing(false);
  };

  const filteredOrders = useMemo(() => {
    if (activeTab === 'ALL') return orders;
    if (activeTab === 'ACTIVE') {
      return orders.filter(
        (o) =>
          o.orderStatus === OrderStatus.PLACED ||
          (o.orderStatus as any) === 'PLACED' ||
          o.orderStatus === OrderStatus.PARTIALLY_SHIPPED ||
          (o.orderStatus as any) === 'PARTIALLY_SHIPPED' ||
          (o.orderStatus as any) === 'PROCESSING' ||
          (o.orderStatus as any) === 'SHIPPED' ||
          o.orderStatus === OrderStatus.PARTIALLY_DELIVERED ||
          o.orderStatus === OrderStatus.PARTIALLY_CANCELLED ||
          o.orderStatus === OrderStatus.UNDER_DISPUTE
      );
    }
    if (activeTab === 'DELIVERED') {
      return orders.filter(
        (o) =>
          o.orderStatus === OrderStatus.DELIVERED ||
          (o.orderStatus as any) === 'DELIVERED' ||
          (o.orderStatus as any) === 'COMPLETED'
      );
    }
    if (activeTab === 'CANCELLED') {
      return orders.filter(
        (o) => o.orderStatus === OrderStatus.CANCELLED || (o.orderStatus as any) === 'CANCELLED'
      );
    }
    return orders;
  }, [orders, activeTab]);

  const getStatusBadge = (status: OrderStatus | string) => {
    switch (status) {
      case OrderStatus.PLACED:
      case 'PLACED':
        return <Badge variant="neutral" label="Order Placed" />;
      case OrderStatus.PARTIALLY_SHIPPED:
      case 'PARTIALLY_SHIPPED':
        return <Badge variant="brand" label="Partially Shipped" />;
      case 'SHIPPED':
        return <Badge variant="brand" label="Dispatched" />;
      case OrderStatus.PARTIALLY_DELIVERED:
      case 'PARTIALLY_DELIVERED':
        return <Badge variant="verified" label="Partially Delivered" />;
      case OrderStatus.DELIVERED:
      case 'DELIVERED':
      case 'COMPLETED':
        return <Badge variant="verified" label="Delivered" />;
      case OrderStatus.PARTIALLY_CANCELLED:
      case 'PARTIALLY_CANCELLED':
        return <Badge variant="warning" label="Partially Cancelled" />;
      case OrderStatus.CANCELLED:
      case 'CANCELLED':
        return <Badge variant="sale" label="Cancelled" />;
      case OrderStatus.UNDER_DISPUTE:
      case 'UNDER_DISPUTE':
        return <Badge variant="warning" label="Under Dispute" />;
      default:
        return <Badge variant="neutral" label={String(status)} />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']} testID="order-history-screen">
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Profile"
          onPress={() => router.back()}
          style={styles.backButton}
          testID="orders-back-button"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>My Orders</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabsRow}>
        {(['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'] as FilterTab[]).map((tab) => {
          const isSelected = activeTab === tab;
          const labels: Record<FilterTab, string> = {
            ALL: 'All Orders',
            ACTIVE: 'In Progress',
            DELIVERED: 'Delivered',
            CANCELLED: 'Cancelled',
          };

          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.filterTabPill, isSelected && styles.filterTabPillActive]}
              testID={`filter-tab-${tab.toLowerCase()}`}
            >
              <Text
                style={[
                  styles.filterTabText,
                  isSelected && styles.filterTabTextActive,
                ]}
              >
                {labels[tab]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand.primary}
          />
        }
      >
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.brand.primary} />
            <Text style={styles.loadingText}>Retrieving your artisan orders...</Text>
          </View>
        ) : filteredOrders.length === 0 ? (
          <View style={styles.emptyContainer} testID="orders-empty-state">
            <View style={styles.emptyIconCircle}>
              <Ionicons name="bag-handle-outline" size={38} color={colors.text.secondary} />
            </View>
            <Text style={styles.emptyTitle}>No Orders Found</Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === 'ALL'
                ? "You haven't placed any orders yet. Discover handcrafted apparel from master weavers."
                : `You have no ${activeTab.toLowerCase()} orders.`}
            </Text>
            <Pressable
              onPress={() => router.replace('/(tabs)' as any)}
              style={styles.exploreButton}
              testID="explore-catalog-button"
            >
              <Text style={styles.exploreButtonText}>Explore Catalog</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.ordersList}>
            {filteredOrders.map((order) => {
              const dateStr = new Date(order.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });

              const itemsCount = (order.orderItems || []).reduce(
                (sum, it) => sum + (it.quantity || 1),
                0
              );

              return (
                <Pressable
                  key={order.id || order.orderNumber}
                  style={styles.orderCard}
                  onPress={() => router.push(`/orders/${order.id || order.orderNumber}` as any)}
                  testID={`order-card-${order.orderNumber}`}
                >
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View>
                      <Text style={styles.orderNumberText}>#{order.orderNumber}</Text>
                      <Text style={styles.orderDateText}>{dateStr}</Text>
                    </View>
                    {getStatusBadge(order.orderStatus)}
                  </View>

                  {/* Garment previews */}
                  <View style={styles.itemsPreviewRow}>
                    {(order.orderItems || []).slice(0, 3).map((item, idx) => {
                      const img =
                        item.product?.images?.[0]?.imageUrl ||
                        (item as any).imageUrl ||
                        'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300';
                      return (
                        <View key={item.id || idx} style={styles.itemThumbWrapper}>
                          <Image source={{ uri: img }} style={styles.itemThumb} resizeMode="cover" />
                        </View>
                      );
                    })}
                    {(order.orderItems || []).length > 3 && (
                      <View style={styles.moreItemsBubble}>
                        <Text style={styles.moreItemsText}>
                          +{(order.orderItems || []).length - 3}
                        </Text>
                      </View>
                    )}
                    <View style={styles.summaryDetails}>
                      <Text style={styles.summaryCount}>
                        {itemsCount} {itemsCount === 1 ? 'Garment' : 'Garments'}
                      </Text>
                      <Text style={styles.summaryTotal}>
                        ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                      </Text>
                    </View>
                  </View>

                  {/* Card Footer */}
                  <View style={styles.cardFooter}>
                    <Text style={styles.trackDetailsLink}>View Details & Tracking →</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backButton: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 20,
    color: colors.text.primary,
  },
  headerRightPlaceholder: {
    width: touchTarget.minWidth,
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterTabPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterTabPillActive: {
    backgroundColor: colors.text.primary,
    borderColor: colors.text.primary,
  },
  filterTabText: {
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.secondary,
  },
  filterTabTextActive: {
    color: '#FFFFFF',
    fontFamily: 'Outfit_600SemiBold',
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  exploreButton: {
    backgroundColor: colors.brand.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  exploreButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
  },
  ordersList: {
    gap: 14,
  },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderNumberText: {
    fontSize: 15,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
  },
  orderDateText: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 2,
  },
  itemsPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F3EFE6',
  },
  itemThumbWrapper: {
    width: 44,
    height: 58,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemThumb: {
    width: '100%',
    height: '100%',
  },
  moreItemsBubble: {
    width: 44,
    height: 58,
    borderRadius: 4,
    backgroundColor: '#F3EFE6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreItemsText: {
    fontSize: 13,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.secondary,
  },
  summaryDetails: {
    flex: 1,
    alignItems: 'flex-end',
  },
  summaryCount: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  summaryTotal: {
    fontSize: 16,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
    marginTop: 2,
  },
  cardFooter: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  trackDetailsLink: {
    fontSize: 13,
    fontFamily: 'Outfit_500Medium',
    color: colors.brand.primary,
  },
});
