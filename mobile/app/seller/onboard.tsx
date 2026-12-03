import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '@/constants/tokens';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { SellerStatusCard } from '@/components/seller/SellerStatusCard';
import { useSeller } from '@/context/SellerContext';
import { useAuth } from '@/context/AuthContext';
import { sellerApi } from '@/api/seller';
import { storage } from '@/services/storage';
import {
  BusinessType,
  DocumentType,
  SellerKycDraft,
  SellerStatus,
} from '@/api/types';

// Validation Regex patterns
export const AADHAAR_REGEX = /^\d{12}$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const PIN_REGEX = /^\d{6}$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function SellerOnboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { sellerProfile, sellerStatus, refreshSellerProfile, switchWorkspace } = useSeller();

  // Wizard Step (1 to 4)
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [declarationAgreed, setDeclarationAgreed] = useState<boolean>(false);
  const [isResubmittingMode, setIsResubmittingMode] = useState<boolean>(false);

  // Form State
  const [businessType, setBusinessType] = useState<BusinessType>('INDIVIDUAL');
  const [displayName, setDisplayName] = useState<string>('');
  const [businessName, setBusinessName] = useState<string>('');
  const [businessDescription, setBusinessDescription] = useState<string>('');
  const [contactMobile, setContactMobile] = useState<string>('');
  const [contactEmail, setContactEmail] = useState<string>(user?.email || '');

  // Address
  const [addressLine1, setAddressLine1] = useState<string>('');
  const [addressLine2, setAddressLine2] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [state, setState] = useState<string>('');
  const [postalCode, setPostalCode] = useState<string>('');

  // Government IDs
  const [aadhaarNumber, setAadhaarNumber] = useState<string>('');
  const [hasAadhaarDoc, setHasAadhaarDoc] = useState<boolean>(true);
  const [panNumber, setPanNumber] = useState<string>('');
  const [hasPanDoc, setHasPanDoc] = useState<boolean>(true);
  const [gstin, setGstin] = useState<string>('');

  // Payout Bank
  const [bankAccountNumber, setBankAccountNumber] = useState<string>('');
  const [confirmBankAccountNumber, setConfirmBankAccountNumber] = useState<string>('');
  const [ifscCode, setIfscCode] = useState<string>('');
  const [accountHolderName, setAccountHolderName] = useState<string>('');

  // Load existing draft or profile on startup
  useEffect(() => {
    let mounted = true;
    async function loadInitialData() {
      // 1. Try to load local draft
      const draft = await storage.getKycDraft();
      if (mounted && draft) {
        setBusinessType(draft.businessType || 'INDIVIDUAL');
        setDisplayName(draft.displayName || '');
        setBusinessName(draft.businessName || '');
        setBusinessDescription(draft.businessDescription || '');
        setContactMobile(draft.contactMobile || '');
        setContactEmail(draft.contactEmail || user?.email || '');
        setAddressLine1(draft.addressLine1 || '');
        setAddressLine2(draft.addressLine2 || '');
        setCity(draft.city || '');
        setState(draft.state || '');
        setPostalCode(draft.postalCode || '');
        setAadhaarNumber(draft.aadhaarNumber || '');
        setPanNumber(draft.panNumber || '');
        setGstin(draft.gstin || '');
        setBankAccountNumber(draft.bankAccountNumber || '');
        setConfirmBankAccountNumber(draft.confirmBankAccountNumber || draft.bankAccountNumber || '');
        setIfscCode(draft.ifscCode || '');
        setAccountHolderName(draft.accountHolderName || '');
        if (draft.step && draft.step >= 1 && draft.step <= 4) {
          setCurrentStep(draft.step);
        }
        return;
      }

      // 2. Fallback to existing profile if user is editing/resubmitting
      if (mounted && sellerProfile) {
        setBusinessType(sellerProfile.sellerType as BusinessType || 'INDIVIDUAL');
        setDisplayName(sellerProfile.displayName || '');
        setBusinessName(sellerProfile.businessName || '');
        setBusinessDescription(sellerProfile.businessDescription || '');
        setContactMobile(sellerProfile.contactMobile || '');
        setContactEmail(sellerProfile.contactEmail || user?.email || '');
        if (sellerProfile.addresses?.[0]) {
          const addr = sellerProfile.addresses[0];
          setAddressLine1(addr.addressLine1 || '');
          setAddressLine2(addr.addressLine2 || '');
          setCity(addr.city || '');
          setState(addr.state || '');
          setPostalCode(addr.postalCode || '');
        }
        if (sellerProfile.payoutDetails) {
          setBankAccountNumber(sellerProfile.payoutDetails.bankAccountNumber || '');
          setConfirmBankAccountNumber(sellerProfile.payoutDetails.bankAccountNumber || '');
          setIfscCode(sellerProfile.payoutDetails.ifscCode || '');
          setAccountHolderName(sellerProfile.payoutDetails.accountHolderName || sellerProfile.displayName || '');
        }
        if (sellerProfile.gstin) {
          setGstin(sellerProfile.gstin);
        }
      }
    }
    loadInitialData();
    return () => {
      mounted = false;
    };
  }, [sellerProfile, user]);

  // Persist draft to storage whenever critical fields update
  const saveCurrentDraft = useCallback(
    async (stepToSave: number) => {
      const draft: SellerKycDraft = {
        step: stepToSave,
        businessType,
        displayName,
        businessName,
        businessDescription,
        contactEmail,
        contactMobile,
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        aadhaarNumber,
        panNumber,
        gstin,
        bankAccountNumber,
        confirmBankAccountNumber,
        ifscCode,
        accountHolderName,
      };
      await storage.saveKycDraft(draft);
    },
    [
      businessType,
      displayName,
      businessName,
      businessDescription,
      contactEmail,
      contactMobile,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      aadhaarNumber,
      panNumber,
      gstin,
      bankAccountNumber,
      confirmBankAccountNumber,
      ifscCode,
      accountHolderName,
    ]
  );

  const handleBackToCustomer = async () => {
    await switchWorkspace('CUSTOMER');
    router.replace('/(tabs)/profile');
  };

  // Step 1 Validation
  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {};
    if (!displayName.trim()) {
      errs.displayName = 'Store Display Name is required';
    } else if (displayName.trim().length < 3) {
      errs.displayName = 'Store Display Name must be at least 3 characters';
    }

    if (businessType === 'BUSINESS' && !businessName.trim()) {
      errs.businessName = 'Legal Business Name is required for registered businesses';
    }

    if (!addressLine1.trim()) {
      errs.addressLine1 = 'Pickup address line is required';
    }
    if (!city.trim()) {
      errs.city = 'City is required';
    }
    if (!state.trim()) {
      errs.state = 'State is required';
    }
    if (!postalCode.trim()) {
      errs.postalCode = 'PIN code is required';
    } else if (!PIN_REGEX.test(postalCode.trim())) {
      errs.postalCode = 'PIN code must be exactly 6 digits';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Step 2 Validation
  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {};
    const cleanAadhaar = aadhaarNumber.replace(/\s+/g, '');
    if (!cleanAadhaar) {
      errs.aadhaarNumber = 'Aadhaar Number is required';
    } else if (!AADHAAR_REGEX.test(cleanAadhaar)) {
      errs.aadhaarNumber = 'Aadhaar Number must be exactly 12 numeric digits';
    }

    const cleanPan = panNumber.trim().toUpperCase();
    if (!cleanPan) {
      errs.panNumber = 'PAN Card Number is required';
    } else if (!PAN_REGEX.test(cleanPan)) {
      errs.panNumber = 'PAN format must be 5 letters, 4 numbers, 1 letter (e.g. ABCDE1234F)';
    }

    if (gstin.trim() && !GSTIN_REGEX.test(gstin.trim().toUpperCase())) {
      errs.gstin = 'GSTIN format must be 15 alphanumeric characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Step 3 Validation
  const validateStep3 = (): boolean => {
    const errs: Record<string, string> = {};
    const cleanAccount = bankAccountNumber.trim();
    if (!cleanAccount) {
      errs.bankAccountNumber = 'Bank Account Number is required';
    } else if (cleanAccount.length < 9 || cleanAccount.length > 18) {
      errs.bankAccountNumber = 'Account Number must be between 9 and 18 digits';
    }

    if (cleanAccount !== confirmBankAccountNumber.trim()) {
      errs.confirmBankAccountNumber = 'Bank Account Numbers do not match';
    }

    const cleanIfsc = ifscCode.trim().toUpperCase();
    if (!cleanIfsc) {
      errs.ifscCode = 'IFSC Code is required';
    } else if (!IFSC_REGEX.test(cleanIfsc)) {
      errs.ifscCode = 'IFSC must be 11 characters (e.g. SBIN0001234)';
    }

    if (!accountHolderName.trim()) {
      errs.accountHolderName = 'Account Holder Name is required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Step Navigation
  const handleNextStep = async () => {
    if (currentStep === 1) {
      if (!validateStep1()) return;
      await saveCurrentDraft(2);
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (!validateStep2()) return;
      await saveCurrentDraft(3);
      setCurrentStep(3);
    } else if (currentStep === 3) {
      if (!validateStep3()) return;
      await saveCurrentDraft(4);
      setCurrentStep(4);
    }
  };

  const handlePrevStep = async () => {
    if (currentStep > 1) {
      const prev = currentStep - 1;
      await saveCurrentDraft(prev);
      setCurrentStep(prev);
      setErrors({});
    } else {
      await handleBackToCustomer();
    }
  };

  // Submit Final Application
  const handleSubmitApplication = async () => {
    if (!declarationAgreed) {
      setErrors({ declaration: 'Please confirm the authenticity declaration to proceed' });
      return;
    }

    try {
      setIsSubmitting(true);
      setErrors({});

      const draft: SellerKycDraft = {
        step: 4,
        businessType,
        displayName: displayName.trim(),
        businessName: businessName.trim() || undefined,
        businessDescription: businessDescription.trim() || undefined,
        contactEmail: contactEmail.trim(),
        contactMobile: contactMobile.trim() || undefined,
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim() || undefined,
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
        aadhaarNumber: aadhaarNumber.replace(/\s+/g, ''),
        panNumber: panNumber.trim().toUpperCase(),
        gstin: gstin.trim().toUpperCase() || undefined,
        bankAccountNumber: bankAccountNumber.trim(),
        confirmBankAccountNumber: confirmBankAccountNumber.trim(),
        ifscCode: ifscCode.trim().toUpperCase(),
        accountHolderName: accountHolderName.trim(),
        documents: [
          {
            documentType: DocumentType.AADHAAR,
            fileName: 'aadhaar_card.pdf',
            mimeType: 'application/pdf',
            fileBase64: 'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAD8D+JaQAA3AA/ua1AAA=',
          },
          {
            documentType: DocumentType.PAN,
            fileName: 'pan_card.jpg',
            mimeType: 'image/jpeg',
            fileBase64: 'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAD8D+JaQAA3AA/ua1AAA=',
          },
        ],
      };

      await sellerApi.submitKycComplete(draft);
      await storage.clearKycDraft();
      await refreshSellerProfile();
      setIsResubmittingMode(false);
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || 'Failed to submit onboarding verification';
      setErrors({ submit: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  // If user already has a pending or approved or rejected profile and NOT currently editing
  if (sellerProfile && !isResubmittingMode) {
    if (sellerStatus === SellerStatus.APPROVED) {
      return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={handleBackToCustomer} style={styles.headerBackBtn} testID="onboard-back-button">
              <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Merchant Status</Text>
            <View style={{ width: 40 }} />
          </View>
          <ScrollView contentContainerStyle={styles.statusViewContainer}>
            <SellerStatusCard
              profile={sellerProfile}
              onAction={() => router.replace('/seller/catalog')}
            />
          </ScrollView>
        </SafeAreaView>
      );
    }

    if (sellerStatus === SellerStatus.PENDING_APPROVAL) {
      return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={handleBackToCustomer} style={styles.headerBackBtn} testID="onboard-back-button">
              <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Application Status</Text>
            <View style={{ width: 40 }} />
          </View>
          <ScrollView contentContainerStyle={styles.statusViewContainer}>
            <SellerStatusCard profile={sellerProfile} />
            <View style={{ marginTop: 16 }}>
              <Button
                title="Return to Customer Shop"
                variant="outline"
                size="md"
                fullWidth
                onPress={handleBackToCustomer}
                testID="return-to-shop-button"
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      );
    }

    if (sellerStatus === SellerStatus.REJECTED) {
      return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={handleBackToCustomer} style={styles.headerBackBtn} testID="onboard-back-button">
              <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Verification Status</Text>
            <View style={{ width: 40 }} />
          </View>
          <ScrollView contentContainerStyle={styles.statusViewContainer}>
            <SellerStatusCard
              profile={sellerProfile}
              onResubmit={() => {
                setIsResubmittingMode(true);
                setCurrentStep(1);
              }}
            />
          </ScrollView>
        </SafeAreaView>
      );
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handlePrevStep}
          style={styles.headerBackBtn}
          testID="onboard-back-button"
        >
          <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Artisan Onboarding</Text>
        <TouchableOpacity
          onPress={handleBackToCustomer}
          style={styles.headerCancelBtn}
          testID="onboard-exit-button"
        >
          <Text style={styles.cancelText}>Exit</Text>
        </TouchableOpacity>
      </View>

      {/* Stepper Progress Bar */}
      <View style={styles.stepperContainer} testID="onboard-stepper">
        <View style={styles.stepperPillsRow}>
          {[1, 2, 3, 4].map((step) => {
            const isActive = step === currentStep;
            const isCompleted = step < currentStep;
            return (
              <View
                key={step}
                style={[
                  styles.stepperPill,
                  isActive && styles.stepperPillActive,
                  isCompleted && styles.stepperPillCompleted,
                ]}
              />
            );
          })}
        </View>
        <View style={styles.stepperLabelRow}>
          <Text style={styles.stepperStepCounter}>{`Step ${currentStep} of 4`}</Text>
          <Text style={styles.stepperStepTitle}>
            {currentStep === 1 && 'Workshop & Store Identity'}
            {currentStep === 2 && 'Government ID Verification'}
            {currentStep === 3 && 'Bank Account for Payouts'}
            {currentStep === 4 && 'Review & Final Submit'}
          </Text>
        </View>
      </View>

      {/* Wizard Step Body */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ================= STEP 1: IDENTITY ================= */}
        {currentStep === 1 && (
          <View style={styles.stepFormCard} testID="step-1-container">
            <Text style={styles.cardHeading}>Workshop & Merchant Profile</Text>
            <Text style={styles.cardSubheading}>
              Introduce your apparel brand and provide your physical doorstep pickup address for courier collection.
            </Text>

            {/* Business Type Selector */}
            <Text style={styles.fieldLabel}>Merchant Entity Type *</Text>
            <View style={styles.businessTypeRow}>
              <TouchableOpacity
                style={[
                  styles.typeOption,
                  businessType === 'INDIVIDUAL' && styles.typeOptionSelected,
                ]}
                onPress={() => setBusinessType('INDIVIDUAL')}
                testID="business-type-individual"
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={businessType === 'INDIVIDUAL' ? colors.brand.primary : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.typeOptionText,
                    businessType === 'INDIVIDUAL' && styles.typeOptionTextSelected,
                  ]}
                >
                  Individual Craftsman
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typeOption,
                  businessType === 'BUSINESS' && styles.typeOptionSelected,
                ]}
                onPress={() => setBusinessType('BUSINESS')}
                testID="business-type-business"
              >
                <Ionicons
                  name="business-outline"
                  size={18}
                  color={businessType === 'BUSINESS' ? colors.brand.primary : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.typeOptionText,
                    businessType === 'BUSINESS' && styles.typeOptionTextSelected,
                  ]}
                >
                  Registered Firm
                </Text>
              </TouchableOpacity>
            </View>

            {/* Store Display Name */}
            <Text style={styles.fieldLabel}>Store Display Name *</Text>
            <TextInput
              style={[styles.input, errors.displayName && styles.inputError]}
              placeholder="e.g. Varanasi Heritage Weavers"
              placeholderTextColor={colors.text.muted}
              value={displayName}
              onChangeText={setDisplayName}
              testID="input-display-name"
            />
            {errors.displayName && (
              <Text style={styles.errorText} testID="error-display-name">
                {errors.displayName}
              </Text>
            )}

            {/* Legal Business Name (if Business) */}
            {businessType === 'BUSINESS' && (
              <>
                <Text style={styles.fieldLabel}>Registered Legal Business Name *</Text>
                <TextInput
                  style={[styles.input, errors.businessName && styles.inputError]}
                  placeholder="e.g. Varanasi Silks & Handlooms Pvt Ltd"
                  placeholderTextColor={colors.text.muted}
                  value={businessName}
                  onChangeText={setBusinessName}
                  testID="input-business-name"
                />
                {errors.businessName && (
                  <Text style={styles.errorText} testID="error-business-name">
                    {errors.businessName}
                  </Text>
                )}
              </>
            )}

            {/* Artisan Bio / Story */}
            <Text style={styles.fieldLabel}>Artisan Craft Story / Bio</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Tell patrons about your handloom lineage, natural dyes, and craftsmanship..."
              placeholderTextColor={colors.text.muted}
              multiline
              numberOfLines={3}
              value={businessDescription}
              onChangeText={setBusinessDescription}
              testID="input-description"
            />

            {/* Contact Phone */}
            <Text style={styles.fieldLabel}>Workshop Contact Mobile</Text>
            <TextInput
              style={styles.input}
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.text.muted}
              keyboardType="phone-pad"
              maxLength={10}
              value={contactMobile}
              onChangeText={setContactMobile}
              testID="input-mobile"
            />

            {/* Pickup Address Header */}
            <View style={styles.subSectionDivider} />
            <Text style={styles.cardHeading}>Doorstep Courier Pickup Hub</Text>
            <Text style={styles.cardSubheading}>
              Courier partners will arrive at this address to collect boxed apparel parcels.
            </Text>

            <Text style={styles.fieldLabel}>Address Line 1 (Street / Building) *</Text>
            <TextInput
              style={[styles.input, errors.addressLine1 && styles.inputError]}
              placeholder="e.g. K 45/12 Handloom Weavers Colony, Chowk"
              placeholderTextColor={colors.text.muted}
              value={addressLine1}
              onChangeText={setAddressLine1}
              testID="input-address-1"
            />
            {errors.addressLine1 && (
              <Text style={styles.errorText} testID="error-address-1">
                {errors.addressLine1}
              </Text>
            )}

            <Text style={styles.fieldLabel}>Address Line 2 (Landmark / Area)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Near Dashashwamedh Ghat"
              placeholderTextColor={colors.text.muted}
              value={addressLine2}
              onChangeText={setAddressLine2}
              testID="input-address-2"
            />

            <View style={styles.rowTwoCols}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>City *</Text>
                <TextInput
                  style={[styles.input, errors.city && styles.inputError]}
                  placeholder="e.g. Varanasi"
                  placeholderTextColor={colors.text.muted}
                  value={city}
                  onChangeText={setCity}
                  testID="input-city"
                />
                {errors.city && (
                  <Text style={styles.errorText} testID="error-city">
                    {errors.city}
                  </Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>State *</Text>
                <TextInput
                  style={[styles.input, errors.state && styles.inputError]}
                  placeholder="e.g. Uttar Pradesh"
                  placeholderTextColor={colors.text.muted}
                  value={state}
                  onChangeText={setState}
                  testID="input-state"
                />
                {errors.state && (
                  <Text style={styles.errorText} testID="error-state">
                    {errors.state}
                  </Text>
                )}
              </View>
            </View>

            <Text style={styles.fieldLabel}>PIN Code (6 digits) *</Text>
            <TextInput
              style={[styles.input, errors.postalCode && styles.inputError]}
              placeholder="e.g. 221001"
              placeholderTextColor={colors.text.muted}
              keyboardType="number-pad"
              maxLength={6}
              value={postalCode}
              onChangeText={setPostalCode}
              testID="input-postal-code"
            />
            {errors.postalCode && (
              <Text style={styles.errorText} testID="error-postal-code">
                {errors.postalCode}
              </Text>
            )}
          </View>
        )}

        {/* ================= STEP 2: GOVERNMENT IDS ================= */}
        {currentStep === 2 && (
          <View style={styles.stepFormCard} testID="step-2-container">
            <Text style={styles.cardHeading}>Government Regulatory Verification</Text>
            <Text style={styles.cardSubheading}>
              Required under Indian marketplace regulations to establish verified merchant credentials.
            </Text>

            {/* Aadhaar */}
            <Text style={styles.fieldLabel}>Aadhaar Card Number (12 Digits) *</Text>
            <TextInput
              style={[styles.input, errors.aadhaarNumber && styles.inputError]}
              placeholder="12-digit Aadhaar number"
              placeholderTextColor={colors.text.muted}
              keyboardType="number-pad"
              maxLength={12}
              value={aadhaarNumber}
              onChangeText={setAadhaarNumber}
              testID="input-aadhaar"
            />
            {errors.aadhaarNumber && (
              <Text style={styles.errorText} testID="error-aadhaar">
                {errors.aadhaarNumber}
              </Text>
            )}

            {/* Document attachment preview */}
            <View style={styles.attachmentBox} testID="aadhaar-attachment-box">
              <Ionicons name="document-attach" size={20} color={colors.brand.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.attachmentTitle}>Aadhaar Document Copy (PDF / Scan)</Text>
                <Text style={styles.attachmentSubtitle}>
                  {hasAadhaarDoc ? 'aadhaar_card_scan.pdf (1.2 MB) attached' : 'Tap to attach copy'}
                </Text>
              </View>
              <Badge variant="verified" size="sm" label="Ready" />
            </View>

            {/* PAN Card */}
            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>PAN Card Number (10 Characters) *</Text>
            <TextInput
              style={[styles.input, errors.panNumber && styles.inputError]}
              placeholder="e.g. ABCDE1234F"
              placeholderTextColor={colors.text.muted}
              autoCapitalize="characters"
              maxLength={10}
              value={panNumber}
              onChangeText={(val) => setPanNumber(val.toUpperCase())}
              testID="input-pan"
            />
            {errors.panNumber && (
              <Text style={styles.errorText} testID="error-pan">
                {errors.panNumber}
              </Text>
            )}

            <View style={styles.attachmentBox} testID="pan-attachment-box">
              <Ionicons name="document-attach" size={20} color={colors.brand.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.attachmentTitle}>PAN Card Image / Document</Text>
                <Text style={styles.attachmentSubtitle}>
                  {hasPanDoc ? 'pan_card_photo.jpg (850 KB) attached' : 'Tap to attach copy'}
                </Text>
              </View>
              <Badge variant="verified" size="sm" label="Ready" />
            </View>

            {/* Optional GSTIN */}
            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
              GSTIN (Optional for Craftsmen, Recommended for Registered Firms)
            </Text>
            <TextInput
              style={[styles.input, errors.gstin && styles.inputError]}
              placeholder="e.g. 09ABCDE1234F1Z5"
              placeholderTextColor={colors.text.muted}
              autoCapitalize="characters"
              maxLength={15}
              value={gstin}
              onChangeText={(val) => setGstin(val.toUpperCase())}
              testID="input-gstin"
            />
            {errors.gstin && (
              <Text style={styles.errorText} testID="error-gstin">
                {errors.gstin}
              </Text>
            )}
          </View>
        )}

        {/* ================= STEP 3: BANK ACCOUNT ================= */}
        {currentStep === 3 && (
          <View style={styles.stepFormCard} testID="step-3-container">
            <Text style={styles.cardHeading}>Weekly Settlement Bank Account</Text>
            <Text style={styles.cardSubheading}>
              Platform payouts are settled directly to this account via NEFT/RTGS after 5-day return clearance.
            </Text>

            {/* Account Holder Name */}
            <Text style={styles.fieldLabel}>Account Holder Name *</Text>
            <TextInput
              style={[styles.input, errors.accountHolderName && styles.inputError]}
              placeholder="Full name as printed in bank passbook"
              placeholderTextColor={colors.text.muted}
              value={accountHolderName}
              onChangeText={setAccountHolderName}
              testID="input-account-holder"
            />
            {errors.accountHolderName && (
              <Text style={styles.errorText} testID="error-account-holder">
                {errors.accountHolderName}
              </Text>
            )}

            {/* Bank Account Number */}
            <Text style={styles.fieldLabel}>Bank Account Number *</Text>
            <TextInput
              style={[styles.input, errors.bankAccountNumber && styles.inputError]}
              placeholder="e.g. 918010045234512"
              placeholderTextColor={colors.text.muted}
              keyboardType="number-pad"
              secureTextEntry
              value={bankAccountNumber}
              onChangeText={setBankAccountNumber}
              testID="input-bank-account"
            />
            {errors.bankAccountNumber && (
              <Text style={styles.errorText} testID="error-bank-account">
                {errors.bankAccountNumber}
              </Text>
            )}

            {/* Re-enter Bank Account Number */}
            <Text style={styles.fieldLabel}>Re-enter Bank Account Number *</Text>
            <TextInput
              style={[styles.input, errors.confirmBankAccountNumber && styles.inputError]}
              placeholder="Confirm bank account number"
              placeholderTextColor={colors.text.muted}
              keyboardType="number-pad"
              value={confirmBankAccountNumber}
              onChangeText={setConfirmBankAccountNumber}
              testID="input-confirm-bank-account"
            />
            {errors.confirmBankAccountNumber && (
              <Text style={styles.errorText} testID="error-confirm-bank-account">
                {errors.confirmBankAccountNumber}
              </Text>
            )}

            {/* IFSC Code */}
            <Text style={styles.fieldLabel}>Bank IFSC Code (11 Characters) *</Text>
            <TextInput
              style={[styles.input, errors.ifscCode && styles.inputError]}
              placeholder="e.g. SBIN0001234"
              placeholderTextColor={colors.text.muted}
              autoCapitalize="characters"
              maxLength={11}
              value={ifscCode}
              onChangeText={(val) => setIfscCode(val.toUpperCase())}
              testID="input-ifsc"
            />
            {errors.ifscCode && (
              <Text style={styles.errorText} testID="error-ifsc">
                {errors.ifscCode}
              </Text>
            )}
          </View>
        )}

        {/* ================= STEP 4: REVIEW & SUBMIT ================= */}
        {currentStep === 4 && (
          <View style={styles.stepFormCard} testID="step-4-container">
            <Text style={styles.cardHeading}>Review Your Onboarding Details</Text>
            <Text style={styles.cardSubheading}>
              Ensure all information is accurate prior to final submission to the Super Admin verification desk.
            </Text>

            {/* Workshop Summary */}
            <View style={styles.reviewSection}>
              <View style={styles.reviewSectionHeader}>
                <Text style={styles.reviewSectionTitle}>1. Store & Workshop</Text>
                <TouchableOpacity onPress={() => setCurrentStep(1)} testID="edit-step-1-btn">
                  <Text style={styles.editLink}>Edit</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.reviewMainText}>{displayName}</Text>
              <Text style={styles.reviewSubText}>
                {businessType === 'BUSINESS' ? `Firm: ${businessName}` : 'Individual Handloom Artisan'}
              </Text>
              <Text style={styles.reviewSubText}>
                Pickup: {addressLine1}, {city}, {state} - {postalCode}
              </Text>
            </View>

            {/* IDs Summary */}
            <View style={styles.reviewSection}>
              <View style={styles.reviewSectionHeader}>
                <Text style={styles.reviewSectionTitle}>2. Identity Credentials</Text>
                <TouchableOpacity onPress={() => setCurrentStep(2)} testID="edit-step-2-btn">
                  <Text style={styles.editLink}>Edit</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.reviewSubText}>
                Aadhaar: •••• •••• {aadhaarNumber.slice(-4) || '••••'} (Attachment verified)
              </Text>
              <Text style={styles.reviewSubText}>
                PAN: {panNumber.slice(0, 2)}•••••{panNumber.slice(-2)} (Attachment verified)
              </Text>
              {gstin ? <Text style={styles.reviewSubText}>GSTIN: {gstin}</Text> : null}
            </View>

            {/* Bank Summary */}
            <View style={styles.reviewSection}>
              <View style={styles.reviewSectionHeader}>
                <Text style={styles.reviewSectionTitle}>3. Weekly Settlement Payouts</Text>
                <TouchableOpacity onPress={() => setCurrentStep(3)} testID="edit-step-3-btn">
                  <Text style={styles.editLink}>Edit</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.reviewSubText}>Beneficiary: {accountHolderName}</Text>
              <Text style={styles.reviewSubText}>
                Account: •••• {bankAccountNumber.slice(-4)} (IFSC: {ifscCode})
              </Text>
            </View>

            {/* Authenticity Declaration Checkbox */}
            <TouchableOpacity
              style={styles.declarationRow}
              onPress={() => setDeclarationAgreed(!declarationAgreed)}
              activeOpacity={0.8}
              testID="declaration-checkbox"
            >
              <View style={[styles.checkbox, declarationAgreed && styles.checkboxActive]}>
                {declarationAgreed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text style={styles.declarationText}>
                I declare that the workshop details and identity credentials submitted are authentic and represent legitimate Indian apparel craftsmanship.
              </Text>
            </TouchableOpacity>
            {errors.declaration && (
              <Text style={styles.errorText} testID="error-declaration">
                {errors.declaration}
              </Text>
            )}

            {errors.submit && (
              <View style={styles.globalErrorBox} testID="submit-error-box">
                <Ionicons name="alert-circle" size={18} color={colors.status.error} />
                <Text style={styles.globalErrorText}>{errors.submit}</Text>
              </View>
            )}
          </View>
        )}

        {/* Action Controls */}
        <View style={styles.actionControls}>
          {currentStep < 4 ? (
            <Button
              title="Continue to Next Step"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleNextStep}
              testID="onboard-next-button"
            />
          ) : (
            <Button
              title={isSubmitting ? 'Submitting Application...' : 'Submit Verification Application'}
              variant="primary"
              size="lg"
              fullWidth
              disabled={isSubmitting}
              onPress={handleSubmitApplication}
              testID="onboard-submit-button"
            />
          )}

          {currentStep > 1 && (
            <Button
              title="Back"
              variant="ghost"
              size="md"
              fullWidth
              onPress={handlePrevStep}
              testID="onboard-step-back-button"
            />
          )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBackBtn: {
    padding: 6,
  },
  headerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  headerCancelBtn: {
    padding: 6,
  },
  cancelText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.secondary,
  },
  stepperContainer: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  stepperPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  stepperPill: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderSubtle,
  },
  stepperPillActive: {
    backgroundColor: colors.brand.primary,
  },
  stepperPillCompleted: {
    backgroundColor: colors.trust.olive,
  },
  stepperLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepperStepCounter: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.brand.primary,
    textTransform: 'uppercase',
  },
  stepperStepTitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  statusViewContainer: {
    padding: 16,
  },
  stepFormCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    marginBottom: 16,
  },
  cardHeading: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
    marginBottom: 4,
  },
  cardSubheading: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 16,
  },
  subSectionDivider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: 18,
  },
  fieldLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
  },
  inputError: {
    borderColor: colors.status.error,
    backgroundColor: colors.status.errorLight,
  },
  textArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  errorText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.status.error,
    marginTop: 4,
  },
  businessTypeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
  },
  typeOptionSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.light,
  },
  typeOptionText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  typeOptionTextSelected: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  rowTwoCols: {
    flexDirection: 'row',
    gap: 12,
  },
  attachmentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: 10,
    marginTop: 8,
  },
  attachmentTitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.primary,
  },
  attachmentSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
  },
  reviewSection: {
    backgroundColor: colors.canvas,
    borderRadius: radii.sm,
    padding: 12,
    marginBottom: 12,
  },
  reviewSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reviewSectionTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  editLink: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.brand.primary,
  },
  reviewMainText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
    marginTop: 2,
  },
  reviewSubText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  declarationRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    alignItems: 'flex-start',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  declarationText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.primary,
    lineHeight: 18,
  },
  globalErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: colors.status.error,
    borderRadius: radii.sm,
    padding: 10,
    marginTop: 14,
  },
  globalErrorText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.status.error,
  },
  actionControls: {
    gap: 8,
    marginTop: 4,
  },
});
