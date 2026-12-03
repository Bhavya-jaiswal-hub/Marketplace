import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Badge, BadgeVariant } from '@/components/Badge';
import { Button } from '@/components/Button';
import {
  AdjustmentStatus,
  LedgerDirection,
  SettlementBatchStatus,
  SettlementDto,
} from '@/api/types';
import {
  useSellerAdjustments,
  useSellerSettlementReport,
  useSellerSettlements,
} from '@/api/seller';

function formatINR(value: number | string | undefined | null, withDecimals = false): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return withDecimals ? '₹0.00' : '₹0';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  })}`;
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getSettlementBadge(status: SettlementBatchStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case SettlementBatchStatus.SETTLED:
      return { label: 'Settled', variant: 'verified' };
    case SettlementBatchStatus.APPROVED:
      return { label: 'Approved', variant: 'brand' };
    case SettlementBatchStatus.GENERATED:
      return { label: 'Pending Payout', variant: 'warning' };
    case SettlementBatchStatus.CANCELLED:
      return { label: 'Cancelled', variant: 'error' };
    default:
      return { label: status, variant: 'neutral' };
  }
}

export default function SellerEarningsScreen() {
  const [selectedSettlementId, setSelectedSettlementId] = useState<string | null>(null);

  const settlementsQuery = useSellerSettlements({ limit: 20 });
  const adjustmentsQuery = useSellerAdjustments();
  const reportQuery = useSellerSettlementReport(selectedSettlementId ?? undefined);

  const settlements = useMemo<SettlementDto[]>(
    () => settlementsQuery.data?.items ?? [],
    [settlementsQuery.data?.items]
  );

  const latestSettlement = settlements[0] ?? null;

  const summaryTotals = useMemo(() => {
    if (!latestSettlement) {
      return {
        netPayable: 0,
        grossSales: 0,
        commission: 0,
        deductions: 0,
      };
    }
    const grossSales = Number(latestSettlement.grossAmount) || 0;
    const commission = Number(latestSettlement.commissionAmount) || 0;
    const refundDeductions = Number(latestSettlement.refundDeductions) || 0;
    const adjustmentAmount = Number(latestSettlement.adjustmentAmount) || 0;
    const netPayable = Number(latestSettlement.netSettlementAmount) || 0;

    return {
      netPayable,
      grossSales,
      commission,
      deductions: refundDeductions + Math.max(0, adjustmentAmount),
    };
  }, [latestSettlement]);

  const currentDebitBalance = adjustmentsQuery.data?.currentDebitBalance ?? 0;
  const adjustments = useMemo(
    () => adjustmentsQuery.data?.adjustments ?? [],
    [adjustmentsQuery.data?.adjustments]
  );

  const handleRefresh = () => {
    settlementsQuery.refetch();
    adjustmentsQuery.refetch();
  };

  const latestBadge = latestSettlement
    ? getSettlementBadge(latestSettlement.status)
    : { label: 'Active Cycle', variant: 'verified' as BadgeVariant };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={settlementsQuery.isRefetching || adjustmentsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand.primary}
          />
        }
      >
        {/* Header Title */}
        <View style={styles.headerBlock}>
          <Text style={styles.headerTitle}>Weekly Settlement Ledger</Text>
          <Text style={styles.headerSubtitle}>
            Cycle: Every Wednesday · Net payable transferred to verified bank account via NEFT/IMPS
          </Text>
        </View>

        {/* Payout Summary Hero Card */}
        <View style={styles.heroCard} testID="earnings-hero-card">
          <View style={styles.heroTopRow}>
            <Text style={styles.heroLabel}>
              {latestSettlement
                ? `Latest Batch (${latestSettlement.settlementNumber})`
                : 'Estimated Next Payout'}
            </Text>
            <Badge variant={latestBadge.variant} size="sm" label={latestBadge.label} />
          </View>
          <Text style={styles.heroAmount} testID="earnings-net-payable">
            {formatINR(summaryTotals.netPayable, true)}
          </Text>
          <Text style={styles.heroSubtext}>
            {latestSettlement
              ? `Period: ${formatShortDate(latestSettlement.periodFrom)} – ${formatShortDate(latestSettlement.periodTo)}`
              : 'Calculated from orders delivered 7+ days with no open dispute'}
          </Text>

          <View style={styles.heroDivider} />

          <View style={styles.metricRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Gross Sales</Text>
              <Text style={styles.metricValue} testID="earnings-gross-sales">
                {formatINR(summaryTotals.grossSales)}
              </Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Platform Fee</Text>
              <Text style={styles.metricValue} testID="earnings-commission">
                - {formatINR(summaryTotals.commission)}
              </Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Return Debits</Text>
              <Text style={styles.metricValue} testID="earnings-deductions">
                - {formatINR(summaryTotals.deductions)}
              </Text>
            </View>
          </View>
        </View>

        {/* Carried Forward Debit Ledger Shield Card (SRS §5.1, §1.2) */}
        <View style={styles.shieldCard} testID="seller-adjustment-shield">
          <View style={styles.shieldHeader}>
            <View
              style={[
                styles.shieldIconCircle,
                currentDebitBalance > 0 && styles.shieldIconCircleWarn,
              ]}
            >
              <Ionicons
                name={currentDebitBalance > 0 ? 'alert-circle' : 'shield-checkmark'}
                size={20}
                color={currentDebitBalance > 0 ? colors.status.warning : colors.trust.olive}
              />
            </View>
            <View style={styles.shieldMeta}>
              <Text style={styles.shieldTitle}>Seller Adjustment Shield</Text>
              <Text
                style={[
                  styles.shieldSubtitle,
                  currentDebitBalance > 0 && styles.shieldSubtitleWarn,
                ]}
                testID="debit-balance-amount"
              >
                Carried-Forward Debit Balance: {formatINR(currentDebitBalance, true)}
              </Text>
            </View>
          </View>
          <Text style={styles.shieldNotice}>
            Debit balance will be automatically offset against future delivered sales. No direct debit from your bank account.
          </Text>

          {adjustments.length > 0 ? (
            <View style={styles.adjustmentList}>
              {adjustments.slice(0, 5).map((adj) => {
                const isDebit = adj.direction === LedgerDirection.DEBIT;
                return (
                  <View
                    key={adj.id}
                    style={styles.adjustmentRow}
                    testID={`adjustment-row-${adj.id}`}
                  >
                    <View style={styles.adjustmentInfo}>
                      <Text style={styles.adjustmentReason} numberOfLines={2}>
                        {adj.reason}
                      </Text>
                      <Text style={styles.adjustmentMeta}>
                        {adj.type.replace(/_/g, ' ')} · {formatShortDate(adj.createdAt)}
                      </Text>
                    </View>
                    <View style={styles.adjustmentRight}>
                      <Text
                        style={[
                          styles.adjustmentAmount,
                          isDebit ? styles.debitText : styles.creditText,
                        ]}
                      >
                        {isDebit ? '-' : '+'} {formatINR(adj.amount, true)}
                      </Text>
                      <Badge
                        variant={
                          adj.status === AdjustmentStatus.APPLIED
                            ? 'verified'
                            : adj.status === AdjustmentStatus.WRITTEN_OFF
                              ? 'neutral'
                              : 'warning'
                        }
                        size="sm"
                        label={adj.status}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>

        {/* Settlement History Section */}
        <View style={styles.historyCard} testID="settlement-history-list">
          <Text style={styles.historySectionTitle}>Settlement Statements</Text>

          {settlementsQuery.isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="small" color={colors.brand.primary} />
              <Text style={styles.emptyHistoryText}>Loading settlement ledger...</Text>
            </View>
          ) : settlementsQuery.isError ? (
            <View style={styles.emptyHistory}>
              <Ionicons name="alert-circle-outline" size={28} color={colors.status.error} />
              <Text style={styles.emptyHistoryText}>Unable to load settlement statements.</Text>
              <Button
                title="Retry"
                variant="outline"
                size="sm"
                onPress={() => settlementsQuery.refetch()}
              />
            </View>
          ) : settlements.length === 0 ? (
            <View style={styles.emptyHistory} testID="settlement-empty-state">
              <Ionicons name="receipt-outline" size={32} color={colors.text.muted} />
              <Text style={styles.emptyHistoryText}>
                No past settlement disbursements yet. Historical bank UTR transfers will appear here.
              </Text>
            </View>
          ) : (
            <View style={styles.settlementList}>
              {settlements.map((s) => {
                const badge = getSettlementBadge(s.status);
                const deductionsTotal =
                  (Number(s.refundDeductions) || 0) + Math.max(0, Number(s.adjustmentAmount) || 0);

                return (
                  <View
                    key={s.id}
                    style={styles.settlementItemCard}
                    testID={`settlement-card-${s.id}`}
                  >
                    <View style={styles.settlementTopRow}>
                      <View style={styles.settlementTitleCol}>
                        <Text style={styles.settlementNumber}>{s.settlementNumber}</Text>
                        <Text style={styles.settlementPeriod}>
                          {formatShortDate(s.periodFrom)} – {formatShortDate(s.periodTo)}
                        </Text>
                      </View>
                      <Badge variant={badge.variant} size="sm" label={badge.label} />
                    </View>

                    <View style={styles.settlementMetricsGrid}>
                      <View style={styles.settlementMetricCell}>
                        <Text style={styles.settlementCellLabel}>Gross</Text>
                        <Text style={styles.settlementCellValue}>{formatINR(s.grossAmount)}</Text>
                      </View>
                      <View style={styles.settlementMetricCell}>
                        <Text style={styles.settlementCellLabel}>Commission</Text>
                        <Text style={styles.settlementCellValue}>
                          -{formatINR(s.commissionAmount)}
                        </Text>
                      </View>
                      <View style={styles.settlementMetricCell}>
                        <Text style={styles.settlementCellLabel}>Deductions</Text>
                        <Text style={styles.settlementCellValue}>
                          -{formatINR(deductionsTotal)}
                        </Text>
                      </View>
                      <View style={styles.settlementMetricCell}>
                        <Text style={styles.settlementCellLabel}>Net Paid</Text>
                        <Text style={styles.settlementNetValue}>
                          {formatINR(s.netSettlementAmount, true)}
                        </Text>
                      </View>
                    </View>

                    {s.payoutReference ? (
                      <View style={styles.utrRow} testID={`utr-reference-${s.id}`}>
                        <Ionicons name="business-outline" size={14} color={colors.trust.olive} />
                        <Text style={styles.utrText}>
                          {s.payoutMethod} · UTR/Ref: {s.payoutReference}
                        </Text>
                      </View>
                    ) : null}

                    <Button
                      title="View Itemized Breakdown"
                      variant="outline"
                      size="sm"
                      onPress={() => setSelectedSettlementId(s.id)}
                      testID={`view-report-button-${s.id}`}
                    />
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Itemized Settlement Breakdown Modal */}
      <Modal
        visible={Boolean(selectedSettlementId)}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedSettlementId(null)}
        testID="settlement-report-modal"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleCol}>
                <Text style={styles.modalTitle}>Settlement Statement</Text>
                <Text style={styles.modalSubtitle}>
                  {reportQuery.data?.settlementNumber || 'Loading statement...'}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedSettlementId(null)}
                style={styles.closeButton}
                testID="close-report-modal"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={22} color={colors.text.primary} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalBodyContent}
              showsVerticalScrollIndicator={false}
            >
              {reportQuery.isLoading ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={colors.brand.primary} />
                  <Text style={styles.emptyHistoryText}>Generating itemized statement...</Text>
                </View>
              ) : reportQuery.isError || !reportQuery.data ? (
                <View style={styles.emptyHistory}>
                  <Text style={styles.emptyHistoryText}>
                    Could not load itemized settlement report.
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.reportSummaryBox}>
                    <View style={styles.reportSummaryRow}>
                      <Text style={styles.reportLabel}>Gross Delivered Sales</Text>
                      <Text style={styles.reportValue}>
                        {formatINR(reportQuery.data.summary.grossAmount, true)}
                      </Text>
                    </View>
                    <View style={styles.reportSummaryRow}>
                      <Text style={styles.reportLabel}>Platform Commission</Text>
                      <Text style={styles.reportValue}>
                        - {formatINR(reportQuery.data.summary.commissionAmount, true)}
                      </Text>
                    </View>
                    <View style={styles.reportSummaryRow}>
                      <Text style={styles.reportLabel}>Refund Deductions</Text>
                      <Text style={styles.reportValue}>
                        - {formatINR(reportQuery.data.summary.refundDeductions, true)}
                      </Text>
                    </View>
                    <View style={styles.reportSummaryRow}>
                      <Text style={styles.reportLabel}>Carried-Forward Adjustments</Text>
                      <Text style={styles.reportValue}>
                        {formatINR(reportQuery.data.summary.adjustmentAmount, true)}
                      </Text>
                    </View>
                    <View style={styles.reportDivider} />
                    <View style={styles.reportSummaryRow}>
                      <Text style={styles.reportNetLabel}>Net Settlement Payout</Text>
                      <Text style={styles.reportNetValue}>
                        {formatINR(reportQuery.data.summary.netSettlementAmount, true)}
                      </Text>
                    </View>
                    {reportQuery.data.payoutReference ? (
                      <Text style={styles.reportUtr}>
                        UTR / Reference: {reportQuery.data.payoutReference} ({reportQuery.data.payoutMethod})
                      </Text>
                    ) : null}
                  </View>

                  <Text style={styles.lineItemsTitle}>
                    Order Line Items ({reportQuery.data.items.length})
                  </Text>
                  {reportQuery.data.items.map((line, index) => (
                    <View
                      key={`${line.orderNumber}-${line.sku}-${index}`}
                      style={styles.lineItemCard}
                      testID={`report-line-item-${index}`}
                    >
                      <View style={styles.lineItemTop}>
                        <Text style={styles.lineItemProduct} numberOfLines={1}>
                          {line.productName}
                        </Text>
                        <Text style={styles.lineItemNet}>{formatINR(line.netAmount, true)}</Text>
                      </View>
                      <Text style={styles.lineItemMeta}>
                        Order {line.orderNumber} · SKU {line.sku} · Qty {line.quantity}
                      </Text>
                      <Text style={styles.lineItemMeta}>
                        Gross {formatINR(line.grossAmount, true)} · Fee ({line.commissionRate}%): -
                        {formatINR(line.commissionAmount, true)}
                      </Text>
                    </View>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  headerBlock: {
    marginTop: 4,
    marginBottom: 4,
  },
  headerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 22,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 3,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  heroAmount: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 32,
    color: colors.brand.primary,
    marginBottom: 4,
  },
  heroSubtext: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.muted,
  },
  heroDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 16,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  metricLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  metricValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  shieldCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  shieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  shieldIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.trust.oliveLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldIconCircleWarn: {
    backgroundColor: colors.status.warningLight,
  },
  shieldMeta: {
    flex: 1,
  },
  shieldTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  shieldSubtitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.olive,
    marginTop: 2,
  },
  shieldSubtitleWarn: {
    color: colors.status.warning,
  },
  shieldNotice: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  adjustmentList: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 10,
    gap: 10,
  },
  adjustmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  adjustmentInfo: {
    flex: 1,
  },
  adjustmentReason: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  adjustmentMeta: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.muted,
    marginTop: 2,
  },
  adjustmentRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  adjustmentAmount: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
  },
  debitText: {
    color: colors.status.error,
  },
  creditText: {
    color: colors.trust.olive,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  historySectionTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
    marginBottom: 12,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyHistory: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyHistoryText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.muted,
    textAlign: 'center',
    maxWidth: 240,
  },
  settlementList: {
    gap: 12,
  },
  settlementItemCard: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  settlementTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  settlementTitleCol: {
    flex: 1,
  },
  settlementNumber: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  settlementPeriod: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  settlementMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  settlementMetricCell: {
    flex: 1,
  },
  settlementCellLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.muted,
  },
  settlementCellValue: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.primary,
    marginTop: 2,
  },
  settlementNetValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.brand.primary,
    marginTop: 2,
  },
  utrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.trust.oliveLight,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  utrText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.olive,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(35, 31, 28, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    maxHeight: '88%',
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitleCol: {
    flex: 1,
  },
  modalTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  modalSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  closeButton: {
    width: touchTarget.minWidth,
    height: touchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flexGrow: 0,
  },
  modalBodyContent: {
    padding: 20,
    gap: 12,
  },
  reportSummaryBox: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  reportSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reportLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  reportValue: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  reportDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  reportNetLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  reportNetValue: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.brand.primary,
  },
  reportUtr: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.olive,
    marginTop: 4,
  },
  lineItemsTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
    marginTop: 4,
  },
  lineItemCard: {
    backgroundColor: colors.canvas,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 12,
    gap: 4,
  },
  lineItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  lineItemProduct: {
    flex: 1,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  lineItemNet: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.brand.primary,
  },
  lineItemMeta: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
  },
});
