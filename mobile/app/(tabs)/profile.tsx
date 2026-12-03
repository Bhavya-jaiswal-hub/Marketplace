import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useSeller } from '@/context/SellerContext';
import { useOrders } from '@/api/orders';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, openAuthModal, logout } = useAuth();
  const { sellerProfile, isApprovedSeller, sellerStatus, switchWorkspace } = useSeller();
  const { data: orders = [] } = useOrders(isAuthenticated);

  const getInitials = (name?: string) => {
    if (!name) return 'GP';
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out of The Marketplace?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Profile Card */}
        {isAuthenticated && user ? (
          <View style={styles.profileHeaderCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(user.fullName)}</Text>
            </View>
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {user.fullName}
                </Text>
                <Badge
                  variant="verified"
                  size="sm"
                  label={user.role === 'SELLER' ? 'Artisan' : 'Patron'}
                />
              </View>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user.email}
              </Text>
              <Text style={styles.profilePhone}>Verified Customer</Text>
            </View>
          </View>
        ) : (
          <View style={styles.guestHeaderCard}>
            <View style={styles.guestIconCircle}>
              <Ionicons
                name="person-circle-outline"
                size={44}
                color={colors.text.secondary}
              />
            </View>
            <View style={styles.guestInfo}>
              <Text style={styles.guestTitle}>Welcome, Guest Patron</Text>
              <Text style={styles.guestSubtitle}>
                Sign in to view your past orders, delivery tracking, and saved measurements.
              </Text>
              <View style={styles.guestButtonRow}>
                <Button
                  title="Sign In / Register"
                  variant="primary"
                  size="sm"
                  onPress={openAuthModal}
                  leftIcon={
                    <Ionicons
                      name="log-in-outline"
                      size={16}
                      color={colors.text.inverse}
                    />
                  }
                />
              </View>
            </View>
          </View>
        )}

        {/* Dual-Role Artisan Workspace Switcher Card */}
        <View style={styles.workspaceCard} testID="profile-workspace-switcher-card">
          {isApprovedSeller ? (
            <View style={styles.workspaceApprovedContainer}>
              <View style={styles.workspaceHeaderRow}>
                <View style={styles.workspaceIconBadge}>
                  <Ionicons name="storefront" size={22} color={colors.brand.primary} />
                </View>
                <View style={styles.workspaceHeaderText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.workspaceTitle}>Artisan Workspace</Text>
                    <Badge variant="verified" size="sm" label="Approved Merchant" />
                  </View>
                  <Text style={styles.workspaceSubtitle} numberOfLines={1}>
                    {sellerProfile?.displayName || 'Your Workshop Studio'}
                  </Text>
                </View>
              </View>

              <Text style={styles.workspaceDescription}>
                Manage customer orders, update variant inventory matrix, and review weekly bank payouts.
              </Text>

              <View style={styles.workspaceActionRow}>
                <Button
                  title="Switch to Artisan Workspace"
                  variant="primary"
                  size="md"
                  fullWidth
                  onPress={async () => {
                    await switchWorkspace('SELLER');
                    router.push('/seller/orders' as any);
                  }}
                  leftIcon={
                    <Ionicons
                      name="swap-horizontal"
                      size={18}
                      color={colors.text.inverse}
                    />
                  }
                  testID="switch-to-seller-workspace-button"
                />
              </View>
            </View>
          ) : sellerStatus === 'PENDING_APPROVAL' ? (
            <View style={styles.workspacePendingContainer}>
              <View style={styles.workspaceHeaderRow}>
                <View style={[styles.workspaceIconBadge, { backgroundColor: colors.status.warningLight, borderColor: colors.status.warning }]}>
                  <Ionicons name="time" size={22} color={colors.status.warning} />
                </View>
                <View style={styles.workspaceHeaderText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.workspaceTitle}>Application Under Review</Text>
                    <Badge variant="warning" size="sm" label="Pending" />
                  </View>
                  <Text style={styles.workspaceSubtitle}>
                    {sellerProfile?.displayName || 'Artisan Workshop'}
                  </Text>
                </View>
              </View>
              <Text style={styles.workspaceDescription}>
                Our marketplace verification team is reviewing your KYC documents. Usually takes 24-48 business hours.
              </Text>
              <Button
                title="View Onboarding Status"
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => router.push('/seller/store' as any)}
                testID="view-onboarding-status-button"
              />
            </View>
          ) : sellerStatus === 'REJECTED' ? (
            <View style={styles.workspaceRejectedContainer}>
              <View style={styles.workspaceHeaderRow}>
                <View style={[styles.workspaceIconBadge, { backgroundColor: colors.status.errorLight, borderColor: colors.status.error }]}>
                  <Ionicons name="alert-circle" size={22} color={colors.status.error} />
                </View>
                <View style={styles.workspaceHeaderText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.workspaceTitle}>KYC Needs Attention</Text>
                    <Badge variant="error" size="sm" label="Action Required" />
                  </View>
                  <Text style={styles.workspaceSubtitle}>
                    {sellerProfile?.verification?.rejectionReason || 'Document update requested by Admin'}
                  </Text>
                </View>
              </View>
              <Button
                title="Update & Resubmit KYC"
                variant="primary"
                size="sm"
                fullWidth
                onPress={() => router.push('/seller/onboard' as any)}
                testID="resubmit-kyc-button"
              />
            </View>
          ) : (
            <View style={styles.workspacePatronContainer}>
              <View style={styles.workspaceHeaderRow}>
                <View style={styles.workspaceIconBadge}>
                  <Ionicons name="sparkles-outline" size={22} color={colors.brand.primary} />
                </View>
                <View style={styles.workspaceHeaderText}>
                  <Text style={styles.workspaceTitle}>Sell on The Marketplace</Text>
                  <Text style={styles.workspaceSubtitle}>
                    Artisan & Family Apparel Collective
                  </Text>
                </View>
              </View>
              <Text style={styles.workspaceDescription}>
                Are you a handloom weaver, ethnic craftsperson, or clothing business? Sell directly to thousands of patrons across India.
              </Text>
              <Button
                title="Become an Artisan Seller"
                variant="outline"
                size="md"
                fullWidth
                onPress={() => {
                  if (!isAuthenticated) openAuthModal();
                  else router.push('/seller/onboard' as any);
                }}
                leftIcon={
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={colors.brand.primary}
                  />
                }
                testID="become-seller-button"
              />
            </View>
          )}
        </View>

        {/* Orders & Fulfillment Snapshot */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeaderTitle}>Orders & Lifecycle</Text>

          <Pressable
            style={styles.menuRow}
            onPress={() => {
              if (!isAuthenticated) openAuthModal();
              else router.push('/orders' as any);
            }}
            testID="profile-orders-row"
          >
            <View style={styles.menuIconContainer}>
              <Ionicons
                name="cube-outline"
                size={20}
                color={colors.brand.primary}
              />
            </View>
            <View style={styles.menuTextContainer}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.menuTitle}>My Orders</Text>
                {orders.length > 0 && (
                  <Badge variant="neutral" size="sm" label={String(orders.length)} />
                )}
              </View>
              <Text style={styles.menuSubtitle}>
                Track split fulfillment across independent artisan sellers
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>

          <Pressable
            style={styles.menuRow}
            onPress={() => {
              if (!isAuthenticated) openAuthModal();
              else router.push('/returns' as any);
            }}
            testID="profile-returns-row"
          >
            <View style={styles.menuIconContainer}>
              <Ionicons
                name="repeat-outline"
                size={20}
                color={colors.trust.olive}
              />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Returns & Non-Delivery Disputes</Text>
              <Text style={styles.menuSubtitle}>
                5-day return window · 7-day delivery dispute arbitration
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>
        </View>

        {/* Addresses & Preferences */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeaderTitle}>Saved Details</Text>

          <Pressable
            style={styles.menuRow}
            onPress={() => {
              if (!isAuthenticated) openAuthModal();
            }}
          >
            <View style={styles.menuIconContainer}>
              <Ionicons
                name="location-outline"
                size={20}
                color={colors.text.primary}
              />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Delivery Addresses</Text>
              <Text style={styles.menuSubtitle}>
                Home, Office & Family delivery destinations
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>

          <Pressable style={styles.menuRow}>
            <View style={styles.menuIconContainer}>
              <Ionicons
                name="heart-outline"
                size={20}
                color={colors.sale.burgundy}
              />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Family Measurements & Sizing</Text>
              <Text style={styles.menuSubtitle}>
                Saved size curves for Men, Women & Kids
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>
        </View>

        {/* Platform Governance & Trust */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeaderTitle}>Trust & Artisans</Text>

          <Pressable style={styles.menuRow}>
            <View style={styles.menuIconContainer}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={colors.trust.olive}
              />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Artisan Verification Standards</Text>
              <Text style={styles.menuSubtitle}>
                How we verify local multi-generational shopkeepers
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>

          <Pressable style={styles.menuRow}>
            <View style={styles.menuIconContainer}>
              <Ionicons
                name="help-circle-outline"
                size={20}
                color={colors.text.secondary}
              />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Patron Support & FAQ</Text>
              <Text style={styles.menuSubtitle}>
                Help with orders, shipping fees and fabric care
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>
        </View>

        {/* Sign Out Button if Authenticated */}
        {isAuthenticated && (
          <View style={styles.logoutWrapper}>
            <Button
              title="Sign Out"
              variant="outline"
              size="md"
              onPress={handleLogout}
              fullWidth
              leftIcon={
                <Ionicons
                  name="log-out-outline"
                  size={18}
                  color={colors.brand.primary}
                />
              }
            />
          </View>
        )}

        {/* App Version Info */}
        <View style={styles.versionFooter}>
          <Text style={styles.versionText}>
            Multi-Vendor Clothing Marketplace · Mobile v1.2 (Baseline)
          </Text>
          <Text style={styles.versionSubtext}>
            Direction D: Warm Earthy Artisan & Family Apparel
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  profileHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 16,
    padding: 18,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.brand.light,
    borderWidth: 1.5,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  avatarText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    color: colors.brand.deep,
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  profileName: {
    flex: 1,
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  profileEmail: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 2,
  },
  profilePhone: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.olive,
    marginTop: 2,
  },
  guestHeaderCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  guestIconCircle: {
    marginRight: 12,
  },
  guestInfo: {
    flex: 1,
  },
  guestTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
    marginBottom: 4,
  },
  guestSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
    marginBottom: 12,
  },
  guestButtonRow: {
    alignSelf: 'flex-start',
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    marginHorizontal: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  sectionHeaderTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.text.secondary,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.surfaceSubtle,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  menuIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
  },
  menuSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  logoutWrapper: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  versionFooter: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 24,
  },
  versionText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  versionSubtext: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.muted,
    marginTop: 2,
  },
  workspaceCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  workspaceApprovedContainer: {
    padding: 16,
    backgroundColor: colors.brand.subtle,
    borderWidth: 1,
    borderColor: colors.brand.light,
    borderRadius: radii.card,
  },
  workspacePendingContainer: {
    padding: 16,
    backgroundColor: colors.status.warningLight,
    borderWidth: 1,
    borderColor: colors.status.warning,
    borderRadius: radii.card,
  },
  workspaceRejectedContainer: {
    padding: 16,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: colors.status.error,
    borderRadius: radii.card,
  },
  workspacePatronContainer: {
    padding: 16,
    backgroundColor: colors.surface,
  },
  workspaceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  workspaceIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.brand.light,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workspaceHeaderText: {
    flex: 1,
  },
  workspaceTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  workspaceSubtitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  workspaceDescription: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  workspaceActionRow: {
    marginTop: 2,
  },
});
