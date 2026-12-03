import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { useCustomerReturns, ReturnRequestDto } from '@/api/returns';

type FilterTab = 'ALL' | 'ACTIVE' | 'COMPLETED';

export default function ReturnsListScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const { data: returns = [], isLoading, isRefetching, refetch } = useCustomerReturns();

  const filteredReturns = useMemo(() => {
    return returns.filter((item) => {
      if (activeTab === 'ALL') return true;
      const status = (item.status || '').toUpperCase();
      const isCompleted =
        status === 'REFUNDED' ||
        status === 'COMPLETED' ||
        status === 'REJECTED' ||
        status === 'REJECTED_ON_INSPECTION' ||
        status === 'CANCELLED';
      if (activeTab === 'COMPLETED') return isCompleted;
      if (activeTab === 'ACTIVE') return !isCompleted;
      return true;
    });
  }, [returns, activeTab]);

  const renderReturnItem = ({ item }: { item: ReturnRequestDto }) => {
    const orderItem = item.orderItem;
    const img =
      orderItem?.product?.images?.[0]?.imageUrl ||
      (orderItem as any)?.imageUrl ||
      item.photoUrls?.[0] ||
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300';

    const formattedDate = new Date(item.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const isSellerFault = item.faultClassification === 'SELLER_FAULT';

    return (
      <Pressable
        style={styles.returnCard}
        onPress={() => router.push(`/returns/${item.id}` as any)}
        testID={`return-card-${item.id}`}
      >
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.returnIdText}>Return #{item.id.slice(-6).toUpperCase()}</Text>
            <Text style={styles.dateText}>Requested on {formattedDate}</Text>
          </View>
          <Badge
            variant={
              item.status === 'REFUNDED' || item.status === 'COMPLETED'
                ? 'verified'
                : item.status === 'REJECTED' || item.status === 'REJECTED_ON_INSPECTION'
                  ? 'sale'
                  : 'neutral'
            }
            label={item.status}
          />
        </View>

        {/* Garment Details Row */}
        <View style={styles.itemRow}>
          <Image source={{ uri: img }} style={styles.itemImage} resizeMode="cover" />
          <View style={styles.itemDetails}>
            <Text style={styles.itemName} numberOfLines={2}>
              {orderItem?.productName || 'Handcrafted Artisan Garment'}
            </Text>
            <Text style={styles.itemMeta}>
              Qty: {item.returnQuantity || 1}
              {orderItem?.sizeSnapshot ? ` · Size: ${orderItem.sizeSnapshot}` : ''}
              {orderItem?.colorSnapshot ? ` · Color: ${orderItem.colorSnapshot}` : ''}
            </Text>

            {/* Fault classification pill */}
            <View style={styles.faultPillRow}>
              <View
                style={[
                  styles.faultPill,
                  isSellerFault ? styles.sellerFaultPill : styles.customerFaultPill,
                ]}
              >
                <Ionicons
                  name={isSellerFault ? 'shield-checkmark' : 'person-outline'}
                  size={12}
                  color={isSellerFault ? colors.trust.olive : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.faultPillText,
                    isSellerFault ? styles.sellerFaultText : styles.customerFaultText,
                  ]}
                >
                  {isSellerFault ? 'Seller Fault' : 'Customer Discretion'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Reason snippet */}
        <View style={styles.reasonContainer}>
          <Text style={styles.reasonLabel}>Reason: </Text>
          <Text style={styles.reasonText} numberOfLines={1}>
            {item.reason}
          </Text>
        </View>

        {/* Footer Link */}
        <View style={styles.cardFooter}>
          {item.status === 'APPROVED' && (
            <Text style={styles.actionPromptText}>⚠️ Ready for courier dispatch</Text>
          )}
          <View style={styles.viewDetailsRow}>
            <Text style={styles.viewDetailsText}>View Return Details</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.brand.primary} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']} testID="returns-list-screen">
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.backButton}
          testID="returns-back-button"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>My Returns & Refunds</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        {(['ALL', 'ACTIVE', 'COMPLETED'] as FilterTab[]).map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <Pressable
              key={tab}
              style={[styles.tabButton, isSelected && styles.tabButtonSelected]}
              onPress={() => setActiveTab(tab)}
              testID={`filter-tab-${tab.toLowerCase()}`}
            >
              <Text style={[styles.tabText, isSelected && styles.tabTextSelected]}>
                {tab.charAt(0) + tab.slice(1).toLowerCase()}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.brand.primary} />
          <Text style={styles.loadingText}>Loading your returns...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredReturns}
          keyExtractor={(item) => item.id}
          renderItem={renderReturnItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
              tintColor={colors.brand.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer} testID="returns-empty-state">
              <Ionicons name="arrow-undo-outline" size={48} color={colors.text.secondary} />
              <Text style={styles.emptyTitle}>No returns requested</Text>
              <Text style={styles.emptySubtitle}>
                {activeTab === 'ALL'
                  ? 'You have not submitted any return requests. Return requests can be initiated within 5 days of delivery.'
                  : `No ${activeTab.toLowerCase()} return requests found.`}
              </Text>
            </View>
          }
        />
      )}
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
    fontSize: 18,
    color: colors.text.primary,
  },
  headerRightPlaceholder: {
    width: touchTarget.minWidth,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabButtonSelected: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  tabText: {
    fontSize: 13,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.secondary,
  },
  tabTextSelected: {
    color: '#FFFFFF',
    fontFamily: 'Outfit_600SemiBold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  listContent: {
    padding: 16,
    gap: 14,
  },
  returnCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
  },
  returnIdText: {
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  dateText: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 2,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
  },
  itemImage: {
    width: 60,
    height: 75,
    borderRadius: radii.sm,
    backgroundColor: '#EAE5DF',
  },
  itemDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  itemName: {
    fontSize: 14,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.primary,
  },
  itemMeta: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 2,
  },
  faultPillRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  faultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  sellerFaultPill: {
    backgroundColor: '#EEF3EC',
    borderColor: '#D4E0D1',
  },
  customerFaultPill: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
  },
  faultPillText: {
    fontSize: 11,
    fontFamily: 'Outfit_500Medium',
  },
  sellerFaultText: {
    color: colors.trust.olive,
  },
  customerFaultText: {
    color: colors.text.secondary,
  },
  reasonContainer: {
    flexDirection: 'row',
    backgroundColor: colors.canvas,
    padding: 8,
    borderRadius: radii.sm,
  },
  reasonLabel: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  reasonText: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  actionPromptText: {
    fontSize: 11,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
  viewDetailsText: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 10,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
