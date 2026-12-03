import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import {
  checkoutApi,
  CustomerAddressDto,
  CreateCustomerAddressDto,
} from '@/api/checkout';
import CheckoutScreen from '@/app/checkout/index';
import BagScreen from '@/app/(tabs)/bag';
import { CartProvider, useCart } from '@/context/CartContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { storage } from '@/services/storage';

// Mock apiClient
jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiClient: {
      post: jest.fn(),
      get: jest.fn(),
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
}));

const mockAddresses: CustomerAddressDto[] = [
  {
    id: 'addr-1',
    customerId: 'cust-1',
    fullName: 'Bhavya Jaiswal',
    phoneNumber: '9876543210',
    addressLine1: '42 Heritage Weavers Colony',
    addressLine2: 'Godowlia',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    postalCode: '221001',
    country: 'India',
    addressType: 'HOME',
    isDefaultShipping: true,
    isDefaultBilling: true,
    isActive: true,
  },
  {
    id: 'addr-2',
    customerId: 'cust-1',
    fullName: 'Bhavya Jaiswal (Office)',
    phoneNumber: '9876543211',
    addressLine1: '88 Silk Trading House',
    addressLine2: 'Chowk',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    postalCode: '221002',
    country: 'India',
    addressType: 'WORK',
    isDefaultShipping: false,
    isDefaultBilling: false,
    isActive: true,
  },
];

describe('Phase 4: Order Checkout, Delivery Addresses & Order Placement', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.clearAllMocks();
    await storage.clearCart();
    await storage.clearLegacyCartData();
    await storage.clearSession();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
  });

  describe('1. Checkout API Endpoints', () => {
    test('fetchAddresses calls GET /customers/me/addresses and returns address array', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: mockAddresses,
        },
      });

      const addresses = await checkoutApi.fetchAddresses();
      expect(apiClient.get).toHaveBeenCalledWith('/customers/me/addresses');
      expect(addresses.length).toBe(2);
      expect(addresses[0].fullName).toBe('Bhavya Jaiswal');
      expect(addresses[0].isDefaultShipping).toBe(true);
    });

    test('createAddress calls POST /customers/me/addresses with valid payload', async () => {
      const newAddressDto: CreateCustomerAddressDto = {
        fullName: 'Aarav Sharma',
        phoneNumber: '9812345678',
        addressLine1: '12 Hawa Mahal Road',
        city: 'Jaipur',
        state: 'Rajasthan',
        postalCode: '302002',
        country: 'India',
        isDefaultShipping: true,
      };

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: { id: 'addr-new', ...newAddressDto },
          message: 'Address created successfully',
        },
      });

      const created = await checkoutApi.createAddress(newAddressDto);
      expect(apiClient.post).toHaveBeenCalledWith(
        '/customers/me/addresses',
        newAddressDto
      );
      expect(created.id).toBe('addr-new');
      expect(created.city).toBe('Jaipur');
    });

    test('initiateCheckout calls POST /checkout with shippingAddressId', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            orderId: 'ord-123',
            orderNumber: 'ORD-987654',
            paymentReference: 'pay-ref-abc',
            amount: 2499,
            currency: 'INR',
            expiresAt: '2026-10-18T10:00:00Z',
          },
          message: 'Checkout initiated and inventory reserved for 15 minutes',
        },
      });

      const res = await checkoutApi.initiateCheckout({
        shippingAddressId: 'addr-1',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/checkout', {
        shippingAddressId: 'addr-1',
      });
      expect(res.success).toBe(true);
      expect(res.data.orderNumber).toBe('ORD-987654');
      expect(res.data.amount).toBe(2499);
    });

    test('initiateCheckout falls back to POST /orders/checkout when /checkout returns 404', async () => {
      const err404 = new Error('Cannot POST /api/v1/checkout') as any;
      err404.response = { status: 404 };
      err404.status = 404;

      (apiClient.post as jest.Mock)
        .mockRejectedValueOnce(err404)
        .mockResolvedValueOnce({
          data: {
            success: true,
            data: {
              orderId: 'ord-fallback',
              orderNumber: 'ORD-FALLBACK-123',
              paymentReference: 'pay-fallback',
              amount: 2499,
              currency: 'INR',
            },
          },
        });

      const res = await checkoutApi.initiateCheckout({
        shippingAddressId: 'addr-1',
      });

      expect(apiClient.post).toHaveBeenNthCalledWith(1, '/checkout', {
        shippingAddressId: 'addr-1',
      });
      expect(apiClient.post).toHaveBeenNthCalledWith(2, '/orders/checkout', {
        shippingAddressId: 'addr-1',
      });
      expect(res.data.orderNumber).toBe('ORD-FALLBACK-123');
    });
  });

  describe('2. Guest Checkout Flow (Option A in BagScreen)', () => {
    test('Unauthenticated user clicking Proceed to Checkout opens AuthModal without clearing cart', async () => {
      let tree: renderer.ReactTestRenderer;
      let cartHelper!: ReturnType<typeof useCart>;
      let authHelper!: ReturnType<typeof useAuth>;

      const Helper = () => {
        cartHelper = useCart();
        authHelper = useAuth();
        return null;
      };

      await act(async () => {
        tree = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <CartProvider>
                <Helper />
                <BagScreen />
              </CartProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      // User adds an item to cart
      await act(async () => {
        cartHelper.addToCart({
          productId: 'p-1',
          productTitle: 'Chanderi Silk Saree',
          size: 'Free Size',
          color: 'Maroon',
          unitPrice: 2499,
          sellerId: 's-1',
          sellerName: 'Madhya Handlooms',
        });
      });

      expect(cartHelper.totalItemsCount).toBe(1);
      expect(authHelper.isAuthenticated).toBe(false);
      expect(authHelper.isAuthModalOpen).toBe(false);

      // Find Proceed to Checkout button
      const checkoutBtn = tree!.root.findByProps({
        testID: 'proceed-to-checkout-button',
      });

      await act(async () => {
        checkoutBtn.props.onPress();
      });

      // Auth modal opened, router did NOT push, cart is still intact
      expect(authHelper.isAuthModalOpen).toBe(true);
      expect(mockPush).not.toHaveBeenCalled();
      expect(cartHelper.totalItemsCount).toBe(1);
    });
  });

  describe('3. Interactive Checkout Screen UI & Address Flow', () => {
    const setupCheckoutWithCart = async (isAuth = true) => {
      if (isAuth) {
        await storage.saveTokens('valid-jwt-token', 'refresh-token');
        await storage.saveUser({
          id: 'user-1',
          fullName: 'Bhavya Jaiswal',
          email: 'bhavya@example.com',
          role: 'CUSTOMER',
        });
      }

      (apiClient.get as jest.Mock).mockResolvedValue({
        data: {
          success: true,
          data: mockAddresses,
        },
      });

      const cartRef = { current: null as any };
      const CartInit = () => {
        cartRef.current = useCart();
        return null;
      };

      let testRenderer: renderer.ReactTestRenderer;

      await act(async () => {
        testRenderer = renderer.create(
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <CartProvider>
                <CartInit />
                <CheckoutScreen />
              </CartProvider>
            </AuthProvider>
          </QueryClientProvider>
        );
      });

      // Populate cart with 2 artisan sellers
      await act(async () => {
        cartRef.current.addToCart({
          productId: 'prod-khadi-1',
          productTitle: 'Handspun Khadi Kurta',
          size: 'L',
          color: 'Natural Ivory',
          unitPrice: 1200,
          sellerId: 'seller-radhey',
          sellerName: 'Shree Radhey Handlooms',
          freeShippingThreshold: 999,
        });
        cartRef.current.addToCart({
          productId: 'prod-shawl-2',
          productTitle: 'Pashmina Woolen Stole',
          size: 'Standard',
          color: 'Walnut Brown',
          unitPrice: 800,
          sellerId: 'seller-kashmir',
          sellerName: 'Kashmir Valley Crafts',
          freeShippingThreshold: 999,
        });
      });

      return { tree: testRenderer!, cartRef };
    };

    test('Renders saved addresses and pre-selects default shipping address', async () => {
      const { tree } = await setupCheckoutWithCart(true);

      const addr1Card = tree.root.findByProps({ testID: 'address-card-addr-1' });
      const addr2Card = tree.root.findByProps({ testID: 'address-card-addr-2' });

      expect(addr1Card).toBeDefined();
      expect(addr2Card).toBeDefined();

      // Default address addr-1 should be selected initially
      expect(addr1Card.props.accessibilityState.selected).toBe(true);
      expect(addr2Card.props.accessibilityState.selected).toBe(false);
    });

    test('Allows selecting a different saved address card', async () => {
      const { tree } = await setupCheckoutWithCart(true);

      const addr1Card = tree.root.findByProps({ testID: 'address-card-addr-1' });
      const addr2Card = tree.root.findByProps({ testID: 'address-card-addr-2' });

      // Tap on address 2
      await act(async () => {
        addr2Card.props.onPress();
      });

      expect(addr1Card.props.accessibilityState.selected).toBe(false);
      expect(addr2Card.props.accessibilityState.selected).toBe(true);
    });

    test('Renders all 4 payment options and defaults to Instant UPI', async () => {
      const { tree } = await setupCheckoutWithCart(true);

      const upiOption = tree.root.findByProps({ testID: 'payment-option-upi' });
      const cardOption = tree.root.findByProps({ testID: 'payment-option-card' });
      const netbankingOption = tree.root.findByProps({
        testID: 'payment-option-netbanking',
      });
      const codOption = tree.root.findByProps({ testID: 'payment-option-cod' });

      expect(upiOption.props.accessibilityState.selected).toBe(true);
      expect(cardOption.props.accessibilityState.selected).toBe(false);
      expect(netbankingOption.props.accessibilityState.selected).toBe(false);
      expect(codOption.props.accessibilityState.selected).toBe(false);

      // Select COD
      await act(async () => {
        codOption.props.onPress();
      });

      expect(upiOption.props.accessibilityState.selected).toBe(false);
      expect(codOption.props.accessibilityState.selected).toBe(true);
    });

    test('Multi-Vendor Shipment Transparency Banner renders correctly', async () => {
      const { tree } = await setupCheckoutWithCart(true);

      const banner = tree.root.findByProps({ testID: 'multi-vendor-banner' });
      expect(banner).toBeDefined();
    });

    test('Price breakdown shows subtotal, shipping fees, and grand total', async () => {
      const { tree } = await setupCheckoutWithCart(true);

      const summaryCard = tree.root.findByProps({ testID: 'order-summary-card' });
      expect(summaryCard).toBeDefined();

      // Seller Radhey: 1200 >= 999 => Free shipping (0)
      // Seller Kashmir: 800 < 999 => 79 shipping
      // Subtotal = 2000, Shipping = 79, Grand Total = 2079
      const allText = JSON.stringify(tree.toJSON());
      expect(allText).toContain('2,000');
      expect(allText).toContain('2,079');
      expect(allText).toContain('Shree Radhey Handlooms');
      expect(allText).toContain('Kashmir Valley Crafts');
    });

    test('Add Address Modal validates inputs and creates address', async () => {
      const { tree } = await setupCheckoutWithCart(true);

      const addBtn = tree.root.findByProps({ testID: 'add-address-button' });

      // Open Add Address Modal
      await act(async () => {
        addBtn.props.onPress();
      });

      const modal = tree.root.findByProps({ testID: 'add-address-modal' });
      expect(modal.props.visible).toBe(true);

      const saveBtn = tree.root.findByProps({ testID: 'save-address-button' });

      // Tap Save with empty fields -> shows validation error
      await act(async () => {
        saveBtn.props.onPress();
      });

      // Fill in invalid phone (only 5 digits)
      const inputFullName = tree.root.findByProps({ testID: 'input-fullname' });
      const inputPhone = tree.root.findByProps({ testID: 'input-phone' });
      const inputStreet = tree.root.findByProps({ testID: 'input-street' });
      const inputCity = tree.root.findByProps({ testID: 'input-city' });
      const inputState = tree.root.findByProps({ testID: 'input-state' });
      const inputPincode = tree.root.findByProps({ testID: 'input-pincode' });

      await act(async () => {
        inputFullName.props.onChangeText('Rohit Verma');
        inputPhone.props.onChangeText('12345');
        inputStreet.props.onChangeText('55 Crafts Lane');
        inputCity.props.onChangeText('Lucknow');
        inputState.props.onChangeText('Uttar Pradesh');
        inputPincode.props.onChangeText('226001');
      });

      await act(async () => {
        saveBtn.props.onPress();
      });

      // Now fill valid 10-digit phone
      await act(async () => {
        inputPhone.props.onChangeText('9876501234');
      });

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            id: 'addr-3',
            fullName: 'Rohit Verma',
            phoneNumber: '9876501234',
            addressLine1: '55 Crafts Lane',
            city: 'Lucknow',
            state: 'Uttar Pradesh',
            postalCode: '226001',
            country: 'India',
            isDefaultShipping: true,
          },
        },
      });

      await act(async () => {
        saveBtn.props.onPress();
      });

      expect(apiClient.post).toHaveBeenCalledWith(
        '/customers/me/addresses',
        expect.objectContaining({
          fullName: 'Rohit Verma',
          phoneNumber: '9876501234',
          city: 'Lucknow',
          postalCode: '226001',
        })
      );
    });

    test('Place Order submits initiateCheckout payload, clears cart, and navigates to profile', async () => {
      const { tree, cartRef } = await setupCheckoutWithCart(true);

      (apiClient.post as jest.Mock).mockImplementation(async (url: string) => {
        if (url === '/cart/items') {
          return { data: { success: true } };
        }
        if (url === '/checkout' || url === '/orders/checkout') {
          return {
            data: {
              success: true,
              data: {
                orderId: 'ord-placed-101',
                orderNumber: 'ORD-777888',
                paymentReference: 'pay-xyz',
                amount: 2079,
                currency: 'INR',
              },
              message: 'Checkout initiated and inventory reserved for 15 minutes',
            },
          };
        }
        return { data: {} };
      });

      const placeOrderBtn = tree.root.findByProps({
        testID: 'place-order-button',
      });

      await act(async () => {
        await placeOrderBtn.props.onPress();
      });

      // Verify POST /checkout was called with selectedAddressId (addr-1)
      expect(apiClient.post).toHaveBeenCalledWith('/checkout', {
        shippingAddressId: 'addr-1',
      });

      // Cart cleared in state and storage
      expect(cartRef.current.totalItemsCount).toBe(0);
      expect(cartRef.current.items).toEqual([]);
      expect(await storage.getCart()).toBeNull();

      // Alert shown with success
      expect(Alert.alert).toHaveBeenCalledWith(
        'Order Placed Successfully!',
        expect.stringContaining('ORD-777888'),
        expect.any(Array),
        expect.any(Object)
      );

      // Trigger "View Orders" button from Alert
      const alertButtons = (Alert.alert as jest.Mock).mock.calls[0][2];
      const viewOrdersBtn = alertButtons.find(
        (b: any) => b.text === 'View Orders'
      );
      expect(viewOrdersBtn).toBeDefined();

      act(() => {
        viewOrdersBtn.onPress();
      });

      expect(mockReplace).toHaveBeenCalledWith('/profile');
    });
  });
});
