import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { ReturnTracker } from '@/components/ReturnTracker';
import { ReturnShipmentModal } from '@/components/ReturnShipmentModal';
import { useCustomerReturn } from '@/api/returns';

export default function ReturnDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: returnRequest, isLoading, refetch } = useCustomerReturn(id || '');

  const [shipmentModalVisible, setShipmentModalVisible] = useState(false);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.brand.primary} />
          <Text style={styles.loadingText}>Loading return details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!returnRequest) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
          </Pressable>
          <Text style={styles.headerTitle}>Return Details</Text>
          <View style={styles.headerRightPlaceholder} />
        </View>
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundText}>Return request not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const orderItem = returnRequest.orderItem;
  const isApproved = (returnRequest.status as any) === 'APPROVED';
  const isSellerFault = returnRequest.faultClassification === 'SELLER_FAULT';

  const img =
    orderItem?.product?.images?.[0]?.imageUrl ||
    (orderItem as any)?.imageUrl ||
    returnRequest.photoUrls?.[0] ||
    'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300';

  const createdDate = new Date(returnRequest.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']} testID="return-details-screen">
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.backButton}
          testID="return-details-back-button"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>Return #{returnRequest.id.slice(-6).toUpperCase()}</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Tracker Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={styles.sectionHeaderTitle}>Return Progress</Text>
              <Text style={styles.dateSubtext}>Requested on {createdDate}</Text>
            </View>
            <Badge
              variant={
                returnRequest.status === 'REFUNDED' || returnRequest.status === 'COMPLETED'
                  ? 'verified'
                  : returnRequest.status === 'REJECTED' ||
                    returnRequest.status === 'REJECTED_ON_INSPECTION'
                  ? 'sale'
                  : 'neutral'
              }
              label={returnRequest.status}
            />
          </View>

          <ReturnTracker
            status={returnRequest.status}
            courierName={returnRequest.courierName}
            trackingNumber={returnRequest.trackingNumber}
            refundAmount={returnRequest.refundAmount || orderItem?.unitPrice}
          />
        </View>

        {/* Action Prompt for APPROVED status */}
        {isApproved && (
          <View style={styles.dispatchActionCard} testID="dispatch-action-card">
            <View style={styles.dispatchHeaderRow}>
              <Ionicons name="cube-outline" size={20} color={colors.brand.primary} />
              <Text style={styles.dispatchTitle}>Return Approved — Dispatch Parcel</Text>
            </View>
            <Text style={styles.dispatchBody}>
              Please securely package the garment in its original packaging with all tags attached. Ship via your preferred courier and submit the tracking number below to verify your dispatch.
            </Text>
            <Button
              title="Enter Courier & Tracking AWB"
              variant="primary"
              size="md"
              onPress={() => setShipmentModalVisible(true)}
              testID="open-shipment-modal-button"
            />
          </View>
        )}

        {/* Item Summary Card */}
        <View style={styles.card}>
          <Text style={styles.sectionHeaderTitle}>Returned Garment</Text>
          <View style={styles.itemRow}>
            <Image source={{ uri: img }} style={styles.itemImage} resizeMode="cover" />
            <View style={styles.itemInfo}>
              <Text style={styles.itemName} numberOfLines={2}>
                {orderItem?.productName || 'Artisan Handcrafted Garment'}
              </Text>
              <Text style={styles.itemMeta}>
                Quantity: {returnRequest.returnQuantity || 1}
                {orderItem?.sizeSnapshot ? ` · Size: ${orderItem.sizeSnapshot}` : ''}
                {orderItem?.colorSnapshot ? ` · Color: ${orderItem.colorSnapshot}` : ''}
              </Text>
              {orderItem?.unitPrice && (
                <Text style={styles.itemPrice}>
                  ₹{Number(orderItem.unitPrice).toLocaleString('en-IN')}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Return Reason & Fault Classification */}
        <View style={styles.card}>
          <Text style={styles.sectionHeaderTitle}>Reason & Policy Terms</Text>

          <View style={styles.reasonRow}>
            <Text style={styles.metaLabel}>Reason:</Text>
            <Text style={styles.metaValue}>{returnRequest.reason}</Text>
          </View>

          <View style={styles.reasonRow}>
            <Text style={styles.metaLabel}>Fault Type:</Text>
            <View
              style={[
                styles.faultTag,
                isSellerFault ? styles.sellerFaultTag : styles.customerFaultTag,
              ]}
            >
              <Ionicons
                name={isSellerFault ? 'shield-checkmark' : 'person-outline'}
                size={12}
                color={isSellerFault ? colors.trust.olive : colors.text.secondary}
              />
              <Text
                style={[
                  styles.faultTagText,
                  isSellerFault ? styles.sellerFaultText : styles.customerFaultText,
                ]}
              >
                {isSellerFault ? 'Seller Fault (Reimbursed)' : 'Customer Discretion'}
              </Text>
            </View>
          </View>

          {returnRequest.customerComments && (
            <View style={styles.commentsBox}>
              <Text style={styles.commentsLabel}>Your Notes:</Text>
              <Text style={styles.commentsBody}>{returnRequest.customerComments}</Text>
            </View>
          )}

          {returnRequest.adminRemarks && (
            <View style={styles.adminRemarksBox}>
              <Text style={styles.adminRemarksLabel}>Admin Response:</Text>
              <Text style={styles.adminRemarksBody}>{returnRequest.adminRemarks}</Text>
            </View>
          )}
        </View>

        {/* Refund Policy Disclosure */}
        <View style={styles.refundTermsCard}>
          <Ionicons name="information-circle-outline" size={18} color={colors.trust.olive} />
          <View style={styles.refundTermsTextWrap}>
            <Text style={styles.refundTermsTitle}>Fair Play Settlement Guarantee</Text>
            <Text style={styles.refundTermsBody}>
              {isSellerFault
                ? 'Full refund including shipping is issued within 24 hours after physical QC verification by the artisan workshop.'
                : 'Item purchase price is refunded upon receipt. Return shipping is handled by the customer.'}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Return Shipment Modal */}
      <ReturnShipmentModal
        visible={shipmentModalVisible}
        onClose={() => setShipmentModalVisible(false)}
        returnRequest={returnRequest}
        onSubmitSuccess={() => {
          refetch();
        }}
      />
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
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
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
  notFoundContainer: {
    padding: 30,
    alignItems: 'center',
  },
  notFoundText: {
    fontSize: 16,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.secondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeaderTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  dateSubtext: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  dispatchActionCard: {
    backgroundColor: '#FAF2EF',
    borderWidth: 1,
    borderColor: '#E8D0C5',
    borderRadius: radii.md,
    padding: 16,
    gap: 10,
  },
  dispatchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dispatchTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.brand.primary,
  },
  dispatchBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
  },
  itemImage: {
    width: 65,
    height: 85,
    borderRadius: radii.sm,
    backgroundColor: '#EAE5DF',
  },
  itemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  itemName: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
  },
  itemMeta: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  itemPrice: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.brand.primary,
    marginTop: 4,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.secondary,
    width: 80,
  },
  metaValue: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
    flex: 1,
  },
  faultTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  sellerFaultTag: {
    backgroundColor: '#EEF3EC',
    borderColor: '#D4E0D1',
  },
  customerFaultTag: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
  },
  faultTagText: {
    fontSize: 11,
    fontFamily: 'Outfit_500Medium',
  },
  sellerFaultText: {
    color: colors.trust.olive,
  },
  customerFaultText: {
    color: colors.text.secondary,
  },
  commentsBox: {
    backgroundColor: colors.canvas,
    padding: 10,
    borderRadius: radii.sm,
    gap: 4,
    marginTop: 4,
  },
  commentsLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.text.primary,
  },
  commentsBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    lineHeight: 16,
  },
  adminRemarksBox: {
    backgroundColor: '#FAF2EF',
    padding: 10,
    borderRadius: radii.sm,
    gap: 4,
    marginTop: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.brand.primary,
  },
  adminRemarksLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.brand.primary,
  },
  adminRemarksBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    lineHeight: 16,
  },
  refundTermsCard: {
    flexDirection: 'row',
    backgroundColor: '#EEF3EC',
    borderWidth: 1,
    borderColor: '#D4E0D1',
    borderRadius: radii.md,
    padding: 12,
    gap: 10,
  },
  refundTermsTextWrap: {
    flex: 1,
  },
  refundTermsTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.trust.olive,
  },
  refundTermsBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 16,
  },
});
