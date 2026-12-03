import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { storage } from '@/services/storage';
import { apiClient } from '@/api/client';
import { sellerApi } from '@/api/seller';
import {
  SellerStatus,
  SellerType,
  SellerProfileDto,
  SellerKycDraft,
  DocumentType,
} from '@/api/types';
import { AuthProvider } from '@/context/AuthContext';
import { SellerProvider } from '@/context/SellerContext';
import SellerOnboardScreen, {
  AADHAAR_REGEX,
  PAN_REGEX,
  IFSC_REGEX,
  PIN_REGEX,
  GSTIN_REGEX,
} from '@/app/seller/onboard';
import SellerCategoriesScreen from '@/app/seller/categories';
import { SellerStatusCard } from '@/components/seller/SellerStatusCard';

// Mock apiClient
jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiClient: {
      get: jest.fn(),
      post: jest.fn(),
      patch: jest.fn(),
    },
  };
});

// Mock expo-router
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
  useSegments: () => ['seller'],
}));

describe('Phase 8.1: Seller Onboarding, KYC Verification & Category Authorization Hub', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
    await storage.clearSession();
    await storage.clearActiveWorkspace();
    await storage.clearKycDraft();
  });

  // ================= 1. REGEX FORMAT VALIDATION TESTS =================
  describe('Format Validation Regex Rules (SRS §7.2, §9.2)', () => {
    it('validates Aadhaar number format strictly to 12 numeric digits', () => {
      // Valid
      expect(AADHAAR_REGEX.test('123456789012')).toBe(true);
      expect(AADHAAR_REGEX.test('987654321098')).toBe(true);

      // Invalid: letters, symbols, wrong length
      expect(AADHAAR_REGEX.test('12345678901A')).toBe(false);
      expect(AADHAAR_REGEX.test('12345678901')).toBe(false); // 11 digits
      expect(AADHAAR_REGEX.test('1234567890123')).toBe(false); // 13 digits
      expect(AADHAAR_REGEX.test('')).toBe(false);
      expect(AADHAAR_REGEX.test('1234 5678 9012')).toBe(false); // unstripped spaces
    });

    it('validates PAN card format to 5 letters, 4 digits, 1 letter (uppercase)', () => {
      // Valid
      expect(PAN_REGEX.test('ABCDE1234F')).toBe(true);
      expect(PAN_REGEX.test('BKZPJ9018M')).toBe(true);

      // Invalid: lowercase, wrong structure, wrong length
      expect(PAN_REGEX.test('abcde1234f')).toBe(false);
      expect(PAN_REGEX.test('12345ABCDE')).toBe(false);
      expect(PAN_REGEX.test('ABCDE12345')).toBe(false);
      expect(PAN_REGEX.test('ABCD12345F')).toBe(false);
      expect(PAN_REGEX.test('ABCDE1234')).toBe(false); // 9 chars
      expect(PAN_REGEX.test('ABCDE1234FA')).toBe(false); // 11 chars
    });

    it('validates Bank IFSC code format (4 letters, 0, 6 alphanumeric chars)', () => {
      // Valid
      expect(IFSC_REGEX.test('SBIN0001234')).toBe(true);
      expect(IFSC_REGEX.test('HDFC0000123')).toBe(true);
      expect(IFSC_REGEX.test('UTIB0000456')).toBe(true);

      // Invalid: non-zero 5th char, lowercase, wrong length
      expect(IFSC_REGEX.test('SBIN1001234')).toBe(false);
      expect(IFSC_REGEX.test('sbin0001234')).toBe(false);
      expect(IFSC_REGEX.test('SBIN000123')).toBe(false); // 10 chars
      expect(IFSC_REGEX.test('SBIN00001234')).toBe(false); // 12 chars
    });

    it('validates Indian postal PIN code format strictly to 6 digits', () => {
      expect(PIN_REGEX.test('221001')).toBe(true);
      expect(PIN_REGEX.test('110001')).toBe(true);

      expect(PIN_REGEX.test('22100')).toBe(false); // 5 digits
      expect(PIN_REGEX.test('2210011')).toBe(false); // 7 digits
      expect(PIN_REGEX.test('22100A')).toBe(false);
    });

    it('validates optional GSTIN format (15 alphanumeric characters)', () => {
      expect(GSTIN_REGEX.test('09ABCDE1234F1Z5')).toBe(true);
      expect(GSTIN_REGEX.test('27AAACB1234A1Z9')).toBe(true);

      expect(GSTIN_REGEX.test('09ABCDE1234F1Z')).toBe(false); // 14 chars
      expect(GSTIN_REGEX.test('09ABCDE1234F1Z55')).toBe(false); // 16 chars
      expect(GSTIN_REGEX.test('09abcde1234f1z5')).toBe(false); // lowercase
    });
  });

  // ================= 2. LOCAL DRAFT PERSISTENCE TESTS =================
  describe('Local Draft Storage Persistence (storage.ts)', () => {
    it('persists, rehydrates, and clears KYC onboarding draft', async () => {
      const mockDraft: SellerKycDraft = {
        step: 2,
        businessType: 'INDIVIDUAL',
        displayName: 'Chanderi Weavers Collective',
        businessDescription: 'Master weavers of pure silk Chanderi sarees',
        contactEmail: 'craftsman@chanderi.org',
        contactMobile: '9876543210',
        addressLine1: 'Fort Road, Weaver Colony',
        city: 'Chanderi',
        state: 'Madhya Pradesh',
        postalCode: '473446',
        aadhaarNumber: '998877665544',
        panNumber: 'CHAND1234K',
        bankAccountNumber: '987654321012',
        confirmBankAccountNumber: '987654321012',
        ifscCode: 'SBIN0000345',
        accountHolderName: 'Ramesh Chanderi',
      };

      // Initially null
      expect(await storage.getKycDraft()).toBeNull();

      // Save draft
      await storage.saveKycDraft(mockDraft);

      // Rehydrate
      const loaded = await storage.getKycDraft();
      expect(loaded).not.toBeNull();
      expect(loaded?.displayName).toBe('Chanderi Weavers Collective');
      expect(loaded?.aadhaarNumber).toBe('998877665544');
      expect(loaded?.step).toBe(2);

      // Clear draft
      await storage.clearKycDraft();
      expect(await storage.getKycDraft()).toBeNull();
    });
  });

  // ================= 3. SELLER STATUS CARD TESTS =================
  describe('SellerStatusCard Component (mobile/components/seller/SellerStatusCard.tsx)', () => {
    it('renders PENDING_APPROVAL status card with SLA reassurance text', async () => {
      const pendingProfile: SellerProfileDto = {
        id: 'seller-test-1',
        userId: 'user-1',
        sellerType: SellerType.INDIVIDUAL,
        displayName: 'Kashmir Pashmina Artisans',
        contactEmail: 'pashmina@kashmir.in',
        status: SellerStatus.PENDING_APPROVAL,
        payoutDetails: {
          bankAccountNumber: '123456789012',
          ifscCode: 'JAKA0001234',
        },
      };

      let component: any;
      await act(async () => {
        component = renderer.create(<SellerStatusCard profile={pendingProfile} />);
      });

      const tree = component.toJSON();
      expect(JSON.stringify(tree)).toContain('Application Under Review');
      expect(JSON.stringify(tree)).toContain('Target verification SLA: 24 to 48 business hours');
      expect(JSON.stringify(tree)).toContain('Kashmir Pashmina Artisans');
      expect(JSON.stringify(tree)).toContain('•••• 9012');
    });

    it('renders APPROVED status card with verified artisan badge', async () => {
      const approvedProfile: SellerProfileDto = {
        id: 'seller-test-2',
        userId: 'user-2',
        sellerType: SellerType.BUSINESS,
        displayName: 'Jaipur Block Prints',
        contactEmail: 'prints@jaipur.com',
        status: SellerStatus.APPROVED,
      };

      const onActionMock = jest.fn();
      let component: any;
      await act(async () => {
        component = renderer.create(
          <SellerStatusCard profile={approvedProfile} onAction={onActionMock} />
        );
      });

      const tree = component.toJSON();
      expect(JSON.stringify(tree)).toContain('Verified Artisan Merchant');
      expect(JSON.stringify(tree)).toContain('Go to Catalog Studio');

      // Trigger action button
      const actionBtn = component.root.findByProps({ testID: 'status-approved-cta' });
      act(() => {
        actionBtn.props.onPress();
      });
      expect(onActionMock).toHaveBeenCalledTimes(1);
    });

    it('renders REJECTED status card with reviewer reason and triggers resubmit', async () => {
      const rejectedProfile: SellerProfileDto = {
        id: 'seller-test-3',
        userId: 'user-3',
        sellerType: SellerType.INDIVIDUAL,
        displayName: 'Sambalpuri Weavers',
        contactEmail: 'sambalpur@weavers.in',
        status: SellerStatus.REJECTED,
        verification: {
          id: 'v-3',
          submissionNumber: 1,
          status: 'REJECTED',
          rejectionReason: 'PAN card image was illegible. Please submit a sharp photograph.',
        },
      };

      const onResubmitMock = jest.fn();
      let component: any;
      await act(async () => {
        component = renderer.create(
          <SellerStatusCard profile={rejectedProfile} onResubmit={onResubmitMock} />
        );
      });

      const tree = component.toJSON();
      expect(JSON.stringify(tree)).toContain('Verification Needs Attention');
      expect(JSON.stringify(tree)).toContain(
        'PAN card image was illegible. Please submit a sharp photograph.'
      );
      expect(JSON.stringify(tree)).toContain('Update & Resubmit KYC');

      const resubmitBtn = component.root.findByProps({ testID: 'resubmit-kyc-button' });
      act(() => {
        resubmitBtn.props.onPress();
      });
      expect(onResubmitMock).toHaveBeenCalledTimes(1);
    });

    it('renders SUSPENDED / BLOCKED notice', async () => {
      const suspendedProfile: SellerProfileDto = {
        id: 'seller-test-4',
        userId: 'user-4',
        sellerType: SellerType.BUSINESS,
        displayName: 'Suspended Mills',
        contactEmail: 'suspended@mills.com',
        status: SellerStatus.SUSPENDED,
      };

      let component: any;
      await act(async () => {
        component = renderer.create(<SellerStatusCard profile={suspendedProfile} />);
      });

      const tree = component.toJSON();
      expect(JSON.stringify(tree)).toContain('Merchant Services Restricted');
    });
  });

  // ================= 4. 4-STEP KYC ONBOARDING WIZARD TESTS =================
  describe('4-Step KYC Onboarding Wizard (mobile/app/seller/onboard.tsx)', () => {
    const wrapScreen = (ui: React.ReactElement) => (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SellerProvider>{ui}</SellerProvider>
        </AuthProvider>
      </QueryClientProvider>
    );

    it('renders Step 1 (Workshop Identity) by default and allows toggling business type', async () => {
      let component: any;
      await act(async () => {
        component = renderer.create(wrapScreen(<SellerOnboardScreen />));
      });

      const tree = component.toJSON();
      expect(JSON.stringify(tree)).toContain('Step 1 of 4');
      expect(JSON.stringify(tree)).toContain('Workshop & Merchant Profile');

      // Check business type buttons exist
      const indOption = component.root.findByProps({ testID: 'business-type-individual' });
      const busOption = component.root.findByProps({ testID: 'business-type-business' });

      expect(indOption).toBeTruthy();
      expect(busOption).toBeTruthy();

      // Toggle to Business
      await act(async () => {
        busOption.props.onPress();
      });

      // Now businessName input should be visible
      const busNameInput = component.root.findByProps({ testID: 'input-business-name' });
      expect(busNameInput).toBeTruthy();
    });

    it('blocks navigation from Step 1 to Step 2 if required fields are missing', async () => {
      let component: any;
      await act(async () => {
        component = renderer.create(wrapScreen(<SellerOnboardScreen />));
      });

      const nextBtn = component.root.findByProps({ testID: 'onboard-next-button' });

      // Click continue with empty inputs
      await act(async () => {
        nextBtn.props.onPress();
      });

      // Should still be on Step 1 with error visible
      const tree = component.toJSON();
      expect(JSON.stringify(tree)).toContain('Step 1 of 4');
      expect(JSON.stringify(tree)).toContain('Store Display Name is required');
    });

    it('progresses through Step 1 -> Step 2 -> Step 3 -> Step 4 with validation guards', async () => {
      let component: any;
      await act(async () => {
        component = renderer.create(wrapScreen(<SellerOnboardScreen />));
      });

      // --- STEP 1: Fill Valid Info ---
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-display-name' })
          .props.onChangeText('Chanderi Silks');
        component.root
          .findByProps({ testID: 'input-address-1' })
          .props.onChangeText('Weavers Lane 5');
        component.root.findByProps({ testID: 'input-city' }).props.onChangeText('Chanderi');
        component.root
          .findByProps({ testID: 'input-state' })
          .props.onChangeText('Madhya Pradesh');
        component.root.findByProps({ testID: 'input-postal-code' }).props.onChangeText('473446');
      });

      // Proceed to Step 2
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });

      expect(JSON.stringify(component.toJSON())).toContain('Step 2 of 4');
      expect(JSON.stringify(component.toJSON())).toContain('Government Regulatory Verification');

      // --- STEP 2: Test Invalid Aadhaar/PAN Error ---
      await act(async () => {
        component.root.findByProps({ testID: 'input-aadhaar' }).props.onChangeText('1234'); // too short
        component.root.findByProps({ testID: 'input-pan' }).props.onChangeText('INVALID');
      });

      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });

      // Should still be on Step 2 with errors
      expect(JSON.stringify(component.toJSON())).toContain('Step 2 of 4');
      expect(JSON.stringify(component.toJSON())).toContain(
        'Aadhaar Number must be exactly 12 numeric digits'
      );

      // Now provide valid IDs
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-aadhaar' })
          .props.onChangeText('123456789012');
        component.root.findByProps({ testID: 'input-pan' }).props.onChangeText('ABCDE1234F');
      });

      // Proceed to Step 3
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });

      expect(JSON.stringify(component.toJSON())).toContain('Step 3 of 4');
      expect(JSON.stringify(component.toJSON())).toContain('Weekly Settlement Bank Account');

      // --- STEP 3: Test Account Mismatch & Invalid IFSC ---
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-account-holder' })
          .props.onChangeText('Ramesh Kumar');
        component.root
          .findByProps({ testID: 'input-bank-account' })
          .props.onChangeText('987654321012');
        component.root
          .findByProps({ testID: 'input-confirm-bank-account' })
          .props.onChangeText('987654321099'); // mismatch!
        component.root.findByProps({ testID: 'input-ifsc' }).props.onChangeText('INVALID_IFSC');
      });

      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });

      expect(JSON.stringify(component.toJSON())).toContain('Step 3 of 4');
      expect(JSON.stringify(component.toJSON())).toContain(
        'Bank Account Numbers do not match'
      );

      // Fix bank account match and valid IFSC
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-confirm-bank-account' })
          .props.onChangeText('987654321012');
        component.root.findByProps({ testID: 'input-ifsc' }).props.onChangeText('SBIN0001234');
      });

      // Proceed to Step 4
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });

      expect(JSON.stringify(component.toJSON())).toContain('Step 4 of 4');
      expect(JSON.stringify(component.toJSON())).toContain('Review Your Onboarding Details');
      expect(JSON.stringify(component.toJSON())).toContain('Chanderi Silks');
      expect(JSON.stringify(component.toJSON())).toContain('Ramesh Kumar');

      // Check draft was persisted to storage
      const draft = await storage.getKycDraft();
      expect(draft?.displayName).toBe('Chanderi Silks');
      expect(draft?.step).toBe(4);
    });

    it('submits compound onboarding payload and clears local draft', async () => {
      // Mock compound submission
      const submitSpy = jest.spyOn(sellerApi, 'submitKycComplete').mockResolvedValue({
        id: 'new-seller-id',
        userId: 'user-1',
        sellerType: SellerType.INDIVIDUAL,
        displayName: 'Chanderi Silks',
        contactEmail: 'user@marketplace.in',
        status: SellerStatus.PENDING_APPROVAL,
      });

      let component: any;
      await act(async () => {
        component = renderer.create(wrapScreen(<SellerOnboardScreen />));
      });

      // Pre-fill valid draft into component state by simulating step completion
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-display-name' })
          .props.onChangeText('Chanderi Silks');
        component.root
          .findByProps({ testID: 'input-address-1' })
          .props.onChangeText('Weavers Lane 5');
        component.root.findByProps({ testID: 'input-city' }).props.onChangeText('Chanderi');
        component.root
          .findByProps({ testID: 'input-state' })
          .props.onChangeText('Madhya Pradesh');
        component.root.findByProps({ testID: 'input-postal-code' }).props.onChangeText('473446');
      });
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-aadhaar' })
          .props.onChangeText('123456789012');
        component.root.findByProps({ testID: 'input-pan' }).props.onChangeText('ABCDE1234F');
      });
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });
      await act(async () => {
        component.root
          .findByProps({ testID: 'input-account-holder' })
          .props.onChangeText('Ramesh Kumar');
        component.root
          .findByProps({ testID: 'input-bank-account' })
          .props.onChangeText('987654321012');
        component.root
          .findByProps({ testID: 'input-confirm-bank-account' })
          .props.onChangeText('987654321012');
        component.root.findByProps({ testID: 'input-ifsc' }).props.onChangeText('SBIN0001234');
      });
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-next-button' }).props.onPress();
      });

      // Step 4: Click submit without checking declaration
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-submit-button' }).props.onPress();
      });
      expect(JSON.stringify(component.toJSON())).toContain(
        'Please confirm the authenticity declaration to proceed'
      );

      // Check declaration
      await act(async () => {
        component.root.findByProps({ testID: 'declaration-checkbox' }).props.onPress();
      });

      // Submit
      await act(async () => {
        component.root.findByProps({ testID: 'onboard-submit-button' }).props.onPress();
      });

      expect(submitSpy).toHaveBeenCalledTimes(1);
      const calledDraft = submitSpy.mock.calls[0][0];
      expect(calledDraft.displayName).toBe('Chanderi Silks');
      expect(calledDraft.aadhaarNumber).toBe('123456789012');
      expect(calledDraft.panNumber).toBe('ABCDE1234F');
      expect(calledDraft.ifscCode).toBe('SBIN0001234');

      // Local draft should be purged
      expect(await storage.getKycDraft()).toBeNull();
      submitSpy.mockRestore();
    });
  });

  // ================= 5. CATEGORY AUTHORIZATION HUB TESTS =================
  describe('Category Permission Hub (mobile/app/seller/categories.tsx)', () => {
    const wrapScreen = (ui: React.ReactElement) => (
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    );

    it('renders platform clothing department hierarchy and subcategory status pills', async () => {
      let component: any;
      await act(async () => {
        component = renderer.create(wrapScreen(<SellerCategoriesScreen />));
      });

      const jsonStr = JSON.stringify(component.toJSON());
      expect(jsonStr).toContain('Category Authorization');
      expect(jsonStr).toContain('Authentic Apparel Governance');
      expect(jsonStr).toContain("Men's Apparel");
      expect(jsonStr).toContain("Women's Apparel");
      expect(jsonStr).toContain('Kids & Family Apparel');

      // Verified and pending pills should exist
      expect(jsonStr).toContain('Authorized');
      expect(jsonStr).toContain('Pending Review');
    });

    it('allows multi-selecting unrequested categories and executing batch authorization request', async () => {
      const requestSpy = jest.spyOn(sellerApi, 'requestCategories').mockResolvedValue({
        success: true,
      });

      let component: any;
      await act(async () => {
        component = renderer.create(wrapScreen(<SellerCategoriesScreen />));
      });

      // Initially no bottom bar
      expect(component.root.findAllByProps({ testID: 'categories-sticky-footer' }).length).toBe(0);

      // Select Shirts
      const shirtsItem = component.root.findByProps({ testID: 'category-item-cat-men-shirts' });
      await act(async () => {
        shirtsItem.props.onPress();
      });

      // Sticky bar appears with 1 category selected
      expect(
        component.root.findByProps({ testID: 'categories-sticky-footer' })
      ).toBeTruthy();
      expect(JSON.stringify(component.toJSON())).toContain('1 Category Selected');

      // Select T-Shirts
      const tshirtsItem = component.root.findByProps({
        testID: 'category-item-cat-men-tshirts',
      });
      await act(async () => {
        tshirtsItem.props.onPress();
      });

      expect(JSON.stringify(component.toJSON())).toContain('2 Categories Selected');

      // Click "Request Permission"
      const submitBtn = component.root.findByProps({
        testID: 'submit-category-requests-btn',
      });
      await act(async () => {
        submitBtn.props.onPress();
      });

      expect(requestSpy).toHaveBeenCalledTimes(1);
      expect(requestSpy).toHaveBeenCalledWith(['cat-men-shirts', 'cat-men-tshirts']);

      // Success message displayed
      expect(JSON.stringify(component.toJSON())).toContain(
        'Authorization request submitted for 2 categories'
      );

      requestSpy.mockRestore();
    });
  });
});
