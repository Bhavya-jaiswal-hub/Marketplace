import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { useSeller } from '@/context/SellerContext';

export default function SellerStoreScreen() {
  const router = useRouter();
  const { sellerProfile, isApprovedSeller, sellerStatus } = useSeller();

  const getStatusBadge = () => {
    if (isApprovedSeller) {
      return <Badge variant="verified" size="sm" label="Approved Merchant" />;
    }
    if (sellerStatus === 'PENDING_APPROVAL') {
      return <Badge variant="warning" size="sm" label="Pending Admin Review" />;
    }
    if (sellerStatus === 'REJECTED') {
      return <Badge variant="error" size="sm" label="Action Required: KYC Rejected" />;
    }
    return <Badge variant="neutral" size="sm" label="Artisan Seller" />;
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Store Identity Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.avatar}>
              <Ionicons name="storefront" size={24} color={colors.brand.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.storeName}>
                {sellerProfile?.displayName || 'Artisan Workshop'}
              </Text>
              <Text style={styles.businessType}>
                {sellerProfile?.sellerType === 'BUSINESS'
                  ? 'Commercial Apparel Business'
                  : 'Individual Handloom Craftsman'}
              </Text>
              <View style={styles.badgeRow}>{getStatusBadge()}</View>
            </View>
          </View>
        </View>

        {/* Verification Status Details */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Verification & Trade Documents</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Account Status</Text>
            <Text style={styles.infoValue}>
              {sellerProfile?.status || 'PENDING_APPROVAL'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Business Name</Text>
            <Text style={styles.infoValue}>
              {sellerProfile?.businessName || sellerProfile?.displayName || 'N/A'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Contact Email</Text>
            <Text style={styles.infoValue}>{sellerProfile?.contactEmail || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Contact Mobile</Text>
            <Text style={styles.infoValue}>{sellerProfile?.contactMobile || 'N/A'}</Text>
          </View>
          {sellerProfile?.verification?.rejectionReason && (
            <View style={styles.rejectionBox}>
              <Ionicons name="alert-circle" size={18} color={colors.status.error} />
              <View style={styles.rejectionTextContainer}>
                <Text style={styles.rejectionTitle}>Admin Review Feedback</Text>
                <Text style={styles.rejectionReason}>
                  {sellerProfile.verification.rejectionReason}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Bank & Payout Destination */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Settlement Bank Account</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Account Holder</Text>
            <Text style={styles.infoValue}>
              {sellerProfile?.payoutDetails?.accountHolderName || sellerProfile?.displayName || 'On File'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Bank Account</Text>
            <Text style={styles.infoValue}>
              {sellerProfile?.payoutDetails?.bankAccountNumber
                ? `•••• ${sellerProfile.payoutDetails.bankAccountNumber.slice(-4)}`
                : 'Verified via KYC'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>IFSC Code</Text>
            <Text style={styles.infoValue}>
              {sellerProfile?.payoutDetails?.ifscCode || 'Verified via KYC'}
            </Text>
          </View>
        </View>

        {/* Pickup & Return Address */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Dispatch & Return Address</Text>
          <Text style={styles.addressText}>
            {sellerProfile?.addresses?.[0]
              ? `${sellerProfile.addresses[0].addressLine1}, ${sellerProfile.addresses[0].city}, ${sellerProfile.addresses[0].state} - ${sellerProfile.addresses[0].postalCode}`
              : 'Registered Workshop Dispatch Hub'}
          </Text>
        </View>

        {/* Returns Inspection Hub Link */}
        <View style={styles.card} testID="store-returns-card">
          <View style={styles.cardHeader}>
            <View style={[styles.avatar, { backgroundColor: colors.brand.light }]}>
              <Ionicons name="return-down-back" size={22} color={colors.brand.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.sectionTitle}>Returns & Physical Inspection</Text>
              <Text style={styles.businessType}>
                Confirm courier dropoff of customer return parcels, inspect tag integrity, and approve or dispute returns.
              </Text>
            </View>
          </View>
          <View style={{ marginTop: 12 }}>
            <Button
              title="Open Returns Inspection Desk"
              variant="outline"
              size="sm"
              onPress={() => router.push('/seller/returns')}
              testID="manage-returns-button"
            />
          </View>
        </View>

        {/* Category Authorization Hub Link */}
        <View style={styles.card} testID="store-category-auth-card">
          <View style={styles.cardHeader}>
            <View style={[styles.avatar, { backgroundColor: colors.brand.light }]}>
              <Ionicons name="pricetags" size={22} color={colors.brand.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.sectionTitle}>Category Permissions</Text>
              <Text style={styles.businessType}>
                Request Super Admin authorization to list products in Men's, Women's, or Kids' clothing departments.
              </Text>
            </View>
          </View>
          <View style={{ marginTop: 12 }}>
            <Button
              title="Manage Category Authorization"
              variant="outline"
              size="sm"
              onPress={() => router.push('/seller/categories')}
              testID="manage-categories-button"
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollArea: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.brand.light,
    borderWidth: 1.5,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  storeName: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  businessType: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  sectionTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  infoLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  infoValue: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  rejectionBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: colors.status.error,
    borderRadius: radii.sm,
    padding: 12,
    marginTop: 12,
  },
  rejectionTextContainer: {
    flex: 1,
  },
  rejectionTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.status.error,
  },
  rejectionReason: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.primary,
    marginTop: 2,
    lineHeight: 18,
  },
  addressText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 20,
  },
});
