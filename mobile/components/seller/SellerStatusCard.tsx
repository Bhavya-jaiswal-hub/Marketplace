import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { SellerProfileDto, SellerStatus } from '@/api/types';

interface SellerStatusCardProps {
  profile?: SellerProfileDto | null;
  statusOverride?: SellerStatus | string;
  rejectionReasonOverride?: string;
  onResubmit?: () => void;
  onAction?: () => void;
  testID?: string;
}

export const SellerStatusCard: React.FC<SellerStatusCardProps> = ({
  profile,
  statusOverride,
  rejectionReasonOverride,
  onResubmit,
  onAction,
  testID = 'seller-status-card',
}) => {
  const currentStatus = (statusOverride || profile?.status || 'PENDING_APPROVAL') as SellerStatus;
  const rejectionReason =
    rejectionReasonOverride ||
    profile?.verification?.rejectionReason ||
    'Document quality did not meet regulatory clarity requirements. Please re-upload clear copies.';

  if (currentStatus === SellerStatus.APPROVED) {
    return (
      <View style={[styles.container, styles.approvedCard]} testID={testID}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, styles.approvedIconCircle]}>
            <Ionicons name="shield-checkmark" size={24} color={colors.trust.olive} />
          </View>
          <View style={styles.headerTextContainer}>
            <Badge variant="verified" size="sm" label="Verified Merchant" />
            <Text style={styles.approvedTitle}>Verified Artisan Merchant</Text>
          </View>
        </View>

        <Text style={styles.bodyText}>
          Your workshop is verified and authorized to sell authentic handloom and apparel. Your listings will feature the official artisan trust mark.
        </Text>

        {onAction && (
          <View style={styles.actionRow}>
            <Button
              title="Go to Catalog Studio"
              variant="outline"
              size="sm"
              onPress={onAction}
              testID="status-approved-cta"
            />
          </View>
        )}
      </View>
    );
  }

  if (currentStatus === SellerStatus.REJECTED) {
    return (
      <View style={[styles.container, styles.rejectedCard]} testID={testID}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, styles.rejectedIconCircle]}>
            <Ionicons name="alert-circle" size={24} color={colors.status.error} />
          </View>
          <View style={styles.headerTextContainer}>
            <Badge variant="error" size="sm" label="Action Required: Rejected" />
            <Text style={styles.rejectedTitle}>Verification Needs Attention</Text>
          </View>
        </View>

        <Text style={styles.bodyText}>
          The marketplace verification team was unable to approve your submitted documents:
        </Text>

        <View style={styles.reasonBox} testID="rejection-reason-box">
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.status.error} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.reasonLabel}>Verification Reviewer Note:</Text>
            <Text style={styles.reasonContent} testID="rejection-reason-text">
              {rejectionReason}
            </Text>
          </View>
        </View>

        {onResubmit && (
          <View style={styles.actionRow}>
            <Button
              title="Update & Resubmit KYC"
              variant="primary"
              size="sm"
              fullWidth
              onPress={onResubmit}
              testID="resubmit-kyc-button"
            />
          </View>
        )}
      </View>
    );
  }

  if (currentStatus === SellerStatus.SUSPENDED || currentStatus === SellerStatus.BLOCKED) {
    return (
      <View style={[styles.container, styles.rejectedCard]} testID={testID}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, styles.rejectedIconCircle]}>
            <Ionicons name="warning" size={24} color={colors.status.error} />
          </View>
          <View style={styles.headerTextContainer}>
            <Badge variant="error" size="sm" label="Account Suspended" />
            <Text style={styles.rejectedTitle}>Merchant Services Restricted</Text>
          </View>
        </View>
        <Text style={styles.bodyText}>
          Your seller privileges are temporarily suspended under platform policy regulations. Please contact seller support for compliance resolution.
        </Text>
      </View>
    );
  }

  // Default: PENDING_APPROVAL
  return (
    <View style={[styles.container, styles.pendingCard]} testID={testID}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconCircle, styles.pendingIconCircle]}>
          <Ionicons name="time" size={24} color={colors.status.warning} />
        </View>
        <View style={styles.headerTextContainer}>
          <Badge variant="warning" size="sm" label="Under Verification Review" />
          <Text style={styles.pendingTitle}>Application Under Review</Text>
        </View>
      </View>

      <Text style={styles.bodyText} testID="pending-sla-text">
        Your artisan merchant registration and government ID documents have been submitted to the marketplace verification desk.
      </Text>

      <View style={styles.slaBadgeBox}>
        <Ionicons name="shield-outline" size={16} color={colors.status.warning} />
        <Text style={styles.slaBadgeText}>
          Target verification SLA: 24 to 48 business hours.
        </Text>
      </View>

      {profile && (
        <View style={styles.submittedSummaryBox}>
          <Text style={styles.summaryBoxHeading}>Submitted Information</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Store Display Name:</Text>
            <Text style={styles.summaryValue}>{profile.displayName}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Seller Type:</Text>
            <Text style={styles.summaryValue}>
              {profile.sellerType === 'BUSINESS' ? 'Registered Firm' : 'Individual Craftsman'}
            </Text>
          </View>
          {profile.payoutDetails?.bankAccountNumber && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Settlement Account:</Text>
              <Text style={styles.summaryValue}>
                {`•••• ${profile.payoutDetails.bankAccountNumber.slice(-4)} (${profile.payoutDetails.ifscCode})`}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: radii.card,
    padding: spacing[4],
    borderWidth: 1,
  },
  approvedCard: {
    backgroundColor: colors.trust.oliveLight,
    borderColor: colors.trust.olive,
  },
  pendingCard: {
    backgroundColor: colors.status.warningLight,
    borderColor: colors.status.warning,
  },
  rejectedCard: {
    backgroundColor: colors.status.errorLight,
    borderColor: colors.status.error,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approvedIconCircle: {
    backgroundColor: '#E2EBE0',
  },
  pendingIconCircle: {
    backgroundColor: '#FEF0C7',
  },
  rejectedIconCircle: {
    backgroundColor: '#FEE4E2',
  },
  headerTextContainer: {
    flex: 1,
    gap: 4,
  },
  approvedTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.trust.oliveDeep,
  },
  pendingTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.status.warning,
  },
  rejectedTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.status.error,
  },
  bodyText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
    lineHeight: 19,
    marginBottom: 10,
  },
  slaBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    marginBottom: 8,
  },
  slaBadgeText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.status.warning,
  },
  submittedSummaryBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(181, 71, 8, 0.2)',
  },
  summaryBoxHeading: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.text.primary,
    marginBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  summaryLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  summaryValue: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.primary,
  },
  reasonBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(217, 45, 32, 0.3)',
    borderRadius: radii.sm,
    padding: 10,
    marginVertical: 10,
  },
  reasonLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 11,
    color: colors.status.error,
  },
  reasonContent: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.primary,
    marginTop: 2,
    lineHeight: 16,
  },
  actionRow: {
    marginTop: 8,
  },
});
