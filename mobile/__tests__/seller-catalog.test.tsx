import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { sellerApi } from '@/api/seller';
import {
  ProductDto,
  ProductStatus,
  SellerCategoryItemDto,
  SellerCategoryStatus,
  SellerProfileDto,
  SellerStatus,
  SellerType,
  SizeSetDto,
} from '@/api/types';
import { AuthProvider } from '@/context/AuthContext';
import { SellerProvider } from '@/context/SellerContext';
import {
  VariantMatrixTable,
  generateVariantSku,
  getAllowedSizesFromSizeSet,
  validateVariantMatrix,
} from '@/components/seller/VariantMatrixTable';
import SellerCatalogScreen from '@/app/seller/catalog';
import SellerProductEditScreen from '@/app/seller-product-edit';

// Mock apiClient
jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client');
  return {
    ...actual,
    apiClient: {
      get: jest.fn(),
      post: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
    },
  };
});

// Mock expo-router
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockSearchParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
  useLocalSearchParams: () => mockSearchParams,
  useSegments: () => ['seller'],
}));

const ALPHA_SIZE_SET: SizeSetDto = {
  id: 'sizeset-alpha',
  name: 'Alpha Apparel Sizes',
  code: 'ALPHA',
  values: [
    { id: 'sv-xs', value: 'XS', sortOrder: 1 },
    { id: 'sv-s', value: 'S', sortOrder: 2 },
    { id: 'sv-m', value: 'M', sortOrder: 3 },
    { id: 'sv-l', value: 'L', sortOrder: 4 },
  ],
};

const MENS_WAIST_SIZE_SET: SizeSetDto = {
  id: 'sizeset-waist',
  name: "Men's Waist Sizes",
  code: 'MENS_WAIST',
  values: [
    { id: 'sv-28', value: '28', sortOrder: 1 },
    { id: 'sv-30', value: '30', sortOrder: 2 },
    { id: 'sv-32', value: '32', sortOrder: 3 },
  ],
};

const MOCK_APPROVED_CATEGORIES: SellerCategoryItemDto[] = [
  {
    id: 'cat-kurtas',
    name: 'Handwoven Kurtas',
    slug: 'handwoven-kurtas',
    sizeSetId: 'sizeset-alpha',
    sizeSet: ALPHA_SIZE_SET,
    sellerStatus: SellerCategoryStatus.APPROVED,
  },
  {
    id: 'cat-trousers',
    name: 'Artisan Trousers',
    slug: 'artisan-trousers',
    sizeSetId: 'sizeset-waist',
    sizeSet: MENS_WAIST_SIZE_SET,
    sellerStatus: SellerCategoryStatus.APPROVED,
  },
];

const MOCK_SELLER_PROFILE: SellerProfileDto = {
  id: 'seller-1',
  userId: 'user-1',
  sellerType: SellerType.BUSINESS,
  displayName: 'Kashi Looms',
  businessName: 'Kashi Looms Collective',
  contactEmail: 'kashi@example.com',
  status: SellerStatus.APPROVED,
};

const MOCK_PRODUCTS: ProductDto[] = [
  {
    id: 'prod-1',
    sellerId: 'seller-1',
    subcategoryId: 'cat-kurtas',
    categoryId: 'cat-kurtas',
    title: 'Chanderi Silk Kurta',
    name: 'Chanderi Silk Kurta',
    description: 'Handwoven Chanderi silk kurta with zari border.',
    price: 1799,
    compareAtPrice: 2499,
    status: ProductStatus.ACTIVE,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
    primaryImage: 'https://example.com/kurta-3x4.jpg',
    category: {
      id: 'cat-kurtas',
      name: 'Handwoven Kurtas',
      slug: 'handwoven-kurtas',
      sizeSet: ALPHA_SIZE_SET,
    },
    variants: [
      {
        id: 'var-1',
        productId: 'prod-1',
        sku: 'KASHI-KURTA-NAVY-M',
        size: 'M',
        color: 'Navy',
        stockQuantity: 12,
        availableQuantity: 12,
        lowStockThreshold: 5,
        isActive: true,
      },
    ],
  },
  {
    id: 'prod-2',
    sellerId: 'seller-1',
    subcategoryId: 'cat-trousers',
    categoryId: 'cat-trousers',
    title: 'Khadi Cotton Trouser',
    name: 'Khadi Cotton Trouser',
    description: 'Breathable handspun khadi trouser.',
    price: 1299,
    compareAtPrice: 1499,
    status: ProductStatus.PAUSED,
    createdAt: '2026-11-02T10:00:00Z',
    updatedAt: '2026-11-02T10:00:00Z',
    primaryImage: 'https://example.com/trouser-3x4.jpg',
    category: {
      id: 'cat-trousers',
      name: 'Artisan Trousers',
      slug: 'artisan-trousers',
      sizeSet: MENS_WAIST_SIZE_SET,
    },
    variants: [
      {
        id: 'var-2',
        productId: 'prod-2',
        sku: 'KASHI-TROUSER-SAND-30',
        size: '30',
        color: 'Sand',
        stockQuantity: 2,
        availableQuantity: 2,
        lowStockThreshold: 5,
        isActive: true,
      },
    ],
  },
];

describe('Phase 8.2: Apparel Catalog & Size x Color Variant Matrix Studio', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = {};
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
  });

  const renderWithProviders = (ui: React.ReactElement) =>
    renderer.create(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SellerProvider>{ui}</SellerProvider>
        </AuthProvider>
      </QueryClientProvider>
    );

  // ================= 1. VARIANT MATRIX & SIZE SET HELPERS =================
  describe('Variant Matrix & Size Set Helpers', () => {
    it('generates uppercase SKU codes from store, title, color, and size', () => {
      expect(generateVariantSku('Kashi Looms', 'Chanderi Kurta', 'Navy', 'M')).toBe(
        'KASHI-LO-CHANDERI-K-NAVY-M'
      );
    });

    it('extracts active sizes ordered by sortOrder from SizeSetDto', () => {
      const unordered: SizeSetDto = {
        id: 's1',
        name: 'Alpha',
        code: 'ALPHA',
        values: [
          { id: '3', value: 'L', sortOrder: 3, isActive: true },
          { id: '1', value: 'S', sortOrder: 1, isActive: true },
          { id: '2', value: 'M', sortOrder: 2, isActive: true },
          { id: '4', value: 'XL', sortOrder: 4, isActive: false },
        ],
      };
      expect(getAllowedSizesFromSizeSet(unordered)).toEqual(['S', 'M', 'L']);
    });

    it('rejects saving without variants, duplicate SKUs, or sizes outside Size Set', () => {
      expect(validateVariantMatrix([], ['S', 'M']).valid).toBe(false);

      expect(
        validateVariantMatrix(
          [
            { size: 'M', color: 'Navy', sku: 'SKU-1', stockQuantity: 5, lowStockThreshold: 2 },
            { size: 'L', color: 'Navy', sku: 'sku-1', stockQuantity: 5, lowStockThreshold: 2 },
          ],
          ['M', 'L']
        ).valid
      ).toBe(false);

      const invalidSizeCheck = validateVariantMatrix(
        [{ size: '3XL', color: 'Navy', sku: 'SKU-3XL', stockQuantity: 5, lowStockThreshold: 2 }],
        ['S', 'M', 'L']
      );
      expect(invalidSizeCheck.valid).toBe(false);
      expect(invalidSizeCheck.error).toContain('Size Set');

      expect(
        validateVariantMatrix(
          [{ size: 'M', color: 'Navy', sku: 'SKU-M', stockQuantity: 10, lowStockThreshold: 5 }],
          ['S', 'M', 'L']
        ).valid
      ).toBe(true);
    });
  });

  // ================= 2. SELLER CATALOG API LAYER =================
  describe('Seller Catalog API Client', () => {
    it('fetches seller products, creates product with variants, and adjusts variant stock', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { products: MOCK_PRODUCTS } },
      });
      const list = await sellerApi.getProducts();
      expect(apiClient.get).toHaveBeenCalledWith('/sellers/me/products', { params: undefined });
      expect(list).toHaveLength(2);

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { product: MOCK_PRODUCTS[0] } },
      });
      await sellerApi.createProduct({
        name: 'Chanderi Silk Kurta',
        categoryId: 'cat-kurtas',
        price: 1799,
        variants: [{ size: 'M', color: 'Navy', sku: 'KASHI-KURTA-NAVY-M', stockQuantity: 10 }],
      });
      expect(apiClient.post).toHaveBeenCalledWith(
        '/sellers/me/products',
        expect.objectContaining({ name: 'Chanderi Silk Kurta', categoryId: 'cat-kurtas' })
      );

      (apiClient.patch as jest.Mock).mockResolvedValueOnce({ data: { success: true } });
      await sellerApi.adjustVariantStock('var-1', {
        quantity: 15,
        mode: 'SET',
        reason: 'Restock',
      });
      expect(apiClient.patch).toHaveBeenCalledWith('/sellers/me/variants/var-1/inventory', {
        quantity: 15,
        mode: 'SET',
        reason: 'Restock',
      });
    });
  });

  // ================= 3. VARIANT MATRIX TABLE UI =================
  describe('VariantMatrixTable Component', () => {
    it('renders only sizes from assigned SizeSet and generates Size x Color permutation rows', async () => {
      const onChange = jest.fn();
      let tree!: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          <VariantMatrixTable
            sizeSet={ALPHA_SIZE_SET}
            productTitle="Chanderi Kurta"
            storePrefix="KASHI"
            variants={[]}
            onChange={onChange}
          />
        );
      });

      // Alpha sizes present, Men's Waist size absent
      expect(tree.root.findByProps({ testID: 'size-pill-XS' })).toBeTruthy();
      expect(tree.root.findByProps({ testID: 'size-pill-M' })).toBeTruthy();
      expect(tree.root.findAllByProps({ testID: 'size-pill-30' })).toHaveLength(0);

      // Select Size M and Color Navy
      await act(async () => {
        tree.root.findByProps({ testID: 'size-pill-M' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'color-swatch-navy' }).props.onPress();
      });

      expect(onChange).toHaveBeenLastCalledWith([
        expect.objectContaining({
          size: 'M',
          color: 'Navy',
          sku: 'KASHI-CHANDERI-K-NAVY-M',
          stockQuantity: 10,
          lowStockThreshold: 5,
        }),
      ]);
    });
  });

  // ================= 4. APPAREL PRODUCT EDITOR STUDIO =================
  describe('SellerProductEditScreen', () => {
    beforeEach(() => {
      (apiClient.get as jest.Mock).mockImplementation((url: string) => {
        if (url === '/sellers/me') {
          return Promise.resolve({ data: { success: true, data: { seller: MOCK_SELLER_PROFILE } } });
        }
        if (url === '/sellers/me/categories') {
          return Promise.resolve({
            data: { success: true, data: { categories: MOCK_APPROVED_CATEGORIES } },
          });
        }
        return Promise.resolve({ data: { success: true, data: {} } });
      });
    });

    it('blocks saving without a variant and submits valid Size x Color product', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { product: MOCK_PRODUCTS[0] } },
      });

      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderWithProviders(<SellerProductEditScreen />);
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });

      // Fill title, MRP, price, and select subcategory
      await act(async () => {
        tree.root.findByProps({ testID: 'product-title-input' }).props.onChangeText('Banarasi Kurta');
        tree.root.findByProps({ testID: 'product-mrp-input' }).props.onChangeText('2000');
        tree.root.findByProps({ testID: 'product-price-input' }).props.onChangeText('1500');
        tree.root.findByProps({ testID: 'category-option-cat-kurtas' }).props.onPress();
      });

      // Discount badge should show 25% OFF
      expect(tree.root.findByProps({ testID: 'discount-preview-badge' })).toBeTruthy();

      // Attempt save without any variant -> should show validation error
      await act(async () => {
        tree.root.findByProps({ testID: 'save-product-button' }).props.onPress();
      });
      expect(tree.root.findByProps({ testID: 'product-editor-error' })).toBeTruthy();
      expect(apiClient.post).not.toHaveBeenCalled();

      // Add a 3:4 image and select Size S + Color Ivory
      await act(async () => {
        tree.root.findByProps({ testID: 'image-url-input' }).props.onChangeText('https://example.com/look1.jpg');
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'add-image-button' }).props.onPress();
      });
      expect(tree.root.findByProps({ testID: 'gallery-product-image-0' }).props.aspectRatio).toBe(0.75);

      await act(async () => {
        tree.root.findByProps({ testID: 'size-pill-S' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'color-swatch-ivory' }).props.onPress();
      });

      // Save now succeeds
      await act(async () => {
        await tree.root.findByProps({ testID: 'save-product-button' }).props.onPress();
      });

      expect(apiClient.post).toHaveBeenCalledWith(
        '/sellers/me/products',
        expect.objectContaining({
          name: 'Banarasi Kurta',
          categoryId: 'cat-kurtas',
          price: 1500,
          compareAtPrice: 2000,
          variants: [
            expect.objectContaining({
              size: 'S',
              color: 'Ivory',
              stockQuantity: 10,
            }),
          ],
        })
      );
      expect(mockReplace).toHaveBeenCalledWith('/seller/catalog');
    });
  });

  // ================= 5. ARTISAN PRODUCT FEED SCREEN =================
  describe('SellerCatalogScreen', () => {
    beforeEach(() => {
      (apiClient.get as jest.Mock).mockImplementation((url: string) => {
        if (url === '/sellers/me') {
          return Promise.resolve({ data: { success: true, data: { seller: MOCK_SELLER_PROFILE } } });
        }
        if (url === '/sellers/me/products') {
          return Promise.resolve({
            data: { success: true, data: { products: MOCK_PRODUCTS } },
          });
        }
        return Promise.resolve({ data: { success: true, data: {} } });
      });
    });

    it('renders garment cards, filters by status/low-stock, toggles PAUSED, and updates stock', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { product: { ...MOCK_PRODUCTS[0], status: ProductStatus.PAUSED } } },
      });
      (apiClient.patch as jest.Mock).mockResolvedValueOnce({
        data: { success: true },
      });

      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderWithProviders(<SellerCatalogScreen />);
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });

      // Both cards visible under All
      expect(tree.root.findByProps({ testID: 'catalog-product-card-prod-1' })).toBeTruthy();
      expect(tree.root.findByProps({ testID: 'catalog-product-card-prod-2' })).toBeTruthy();

      // Filter by Low Stock -> only prod-2 (stock 2 <= threshold 5)
      await act(async () => {
        tree.root.findByProps({ testID: 'catalog-filter-low_stock' }).props.onPress();
      });
      expect(tree.root.findAllByProps({ testID: 'catalog-product-card-prod-1' })).toHaveLength(0);
      expect(tree.root.findByProps({ testID: 'catalog-product-card-prod-2' })).toBeTruthy();

      // Switch back to All
      await act(async () => {
        tree.root.findByProps({ testID: 'catalog-filter-all' }).props.onPress();
      });

      // Toggle prod-1 to PAUSED
      await act(async () => {
        tree.root.findByProps({ testID: 'catalog-status-switch-prod-1' }).props.onValueChange(false);
      });
      expect(apiClient.post).toHaveBeenCalledWith('/sellers/me/products/prod-1/pause');

      // Quick stock increment on var-1 (12 -> 13)
      await act(async () => {
        tree.root.findByProps({ testID: 'quick-stock-inc-var-1' }).props.onPress();
      });
      expect(apiClient.patch).toHaveBeenCalledWith('/sellers/me/variants/var-1/inventory', {
        quantity: 13,
        mode: 'SET',
        reason: 'Quick stock increment',
      });

      // Navigate to Add Apparel
      await act(async () => {
        tree.root.findByProps({ testID: 'seller-add-apparel-button' }).props.onPress();
      });
      expect(mockPush).toHaveBeenCalledWith('/seller-product-edit');

      await act(async () => {
        tree.unmount();
      });
    });
  });
});
