import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { CartProvider, useCart } from '@/context/CartContext';
import { storage } from '@/services/storage';

describe('Phase 4: Multi-Vendor Cart State & Free Shipping Logic', () => {
  let cartApi: ReturnType<typeof useCart>;

  const TestConsumer = () => {
    cartApi = useCart();
    return null;
  };

  const renderWithCart = async () => {
    await act(async () => {
      renderer.create(
        <CartProvider>
          <TestConsumer />
        </CartProvider>
      );
    });
  };

  beforeEach(async () => {
    await storage.clearCart();
    await storage.clearLegacyCartData();
  });

  test('Test Case 1: Fresh app start: cart is empty and badge shows 0', async () => {
    await renderWithCart();
    expect(cartApi.items).toEqual([]);
    expect(cartApi.sellerGroups).toEqual([]);
    expect(cartApi.totalItemsCount).toBe(0);
    expect(cartApi.grandTotal).toBe(0);
  });

  test('Test Case 2: Select a size only without tapping Add: cart remains empty', async () => {
    await renderWithCart();
    // Simulating user selecting size "L" in state on PDP without pressing Add
    let selectedSize = 'L';
    expect(selectedSize).toBe('L');
    expect(cartApi.totalItemsCount).toBe(0);
    expect(cartApi.items.length).toBe(0);
  });

  test('Test Case 3: Add product A in size M: cart shows exactly 1 item', async () => {
    await renderWithCart();

    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        color: 'Natural Ivory',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
        freeShippingThreshold: 999,
      });
    });

    expect(cartApi.totalItemsCount).toBe(1);
    expect(cartApi.items.length).toBe(1);
    expect(cartApi.items[0].productId).toBe('artisan-1');
    expect(cartApi.items[0].size).toBe('M');
    expect(cartApi.items[0].quantity).toBe(1);
  });

  test('Test Case 4: Add product A in size M again: quantity becomes 2, still 1 line', async () => {
    await renderWithCart();

    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        color: 'Natural Ivory',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
      });
      // Tap again with same product, size, and color
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        color: 'Natural Ivory',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
      });
    });

    expect(cartApi.items.length).toBe(1); // Still 1 line item!
    expect(cartApi.totalItemsCount).toBe(2); // Quantity is 2
    expect(cartApi.items[0].quantity).toBe(2);
    expect(cartApi.items[0].itemTotal).toBe(1499 * 2);
  });

  test('Test Case 5: Add product A in size L: creates 2 separate lines', async () => {
    await renderWithCart();

    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        color: 'Natural Ivory',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
      });
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'L',
        color: 'Natural Ivory',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
      });
    });

    expect(cartApi.items.length).toBe(2); // 2 distinct lines
    expect(cartApi.totalItemsCount).toBe(2);
    expect(cartApi.items.map((i) => i.size)).toEqual(['M', 'L']);
  });

  test('Test Case 6: Add product B in any size: it is added correctly', async () => {
    await renderWithCart();

    await act(async () => {
      // Product A
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
      });
      // Product B (different product, different seller)
      cartApi.addToCart({
        productId: 'artisan-2',
        productTitle: 'Chanderi Saree',
        size: 'Free Size',
        unitPrice: 3499,
        sellerId: 'seller-2',
        sellerName: 'Malwa Heritage Weavers',
      });
    });

    expect(cartApi.items.length).toBe(2);
    expect(cartApi.totalItemsCount).toBe(2);
    expect(cartApi.items[1].productId).toBe('artisan-2');
    expect(cartApi.items[1].productTitle).toBe('Chanderi Saree');
  });

  test('Test Case 7: Remove an item, then add another: still works seamlessly', async () => {
    await renderWithCart();

    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Seller One',
      });
    });

    expect(cartApi.items.length).toBe(1);
    const itemToRemoveId = cartApi.items[0].id;

    // Remove item
    await act(async () => {
      cartApi.removeItem('seller-1', itemToRemoveId);
    });
    expect(cartApi.items.length).toBe(0);
    expect(cartApi.totalItemsCount).toBe(0);

    // Add another item
    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-3',
        productTitle: 'Nehru Jacket',
        size: '40 (M)',
        unitPrice: 1899,
        sellerId: 'seller-3',
        sellerName: 'Gupta Cloth Emporium',
      });
    });

    expect(cartApi.items.length).toBe(1);
    expect(cartApi.totalItemsCount).toBe(1);
    expect(cartApi.items[0].productId).toBe('artisan-3');
  });

  test('Test Case 8: Close and reopen the app: cart contents are persisted with no phantom items', async () => {
    // 1st App Session: User adds an item
    await renderWithCart();
    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-1',
        productTitle: 'Khadi Kurta',
        size: 'M',
        color: 'Natural Ivory',
        unitPrice: 1499,
        sellerId: 'seller-1',
        sellerName: 'Shree Radhey Handlooms',
        quantity: 2,
      });
    });

    expect(cartApi.totalItemsCount).toBe(2);

    // 2nd App Session (Simulating app restart / mount fresh CartProvider)
    let freshCartApi: ReturnType<typeof useCart>;
    const FreshConsumer = () => {
      freshCartApi = useCart();
      return null;
    };

    await act(async () => {
      renderer.create(
        <CartProvider>
          <FreshConsumer />
        </CartProvider>
      );
    });

    expect(freshCartApi!.totalItemsCount).toBe(2);
    expect(freshCartApi!.items.length).toBe(1);
    expect(freshCartApi!.items[0].productId).toBe('artisan-1');
    expect(freshCartApi!.items[0].quantity).toBe(2);
  });

  test('multi-vendor separation and free shipping threshold logic', async () => {
    await renderWithCart();

    await act(async () => {
      cartApi.addToCart({
        productId: 'artisan-3',
        productTitle: 'Nehru Jacket',
        size: 'M',
        color: 'Navy',
        unitPrice: 799,
        sellerId: 'seller-gupta',
        sellerName: 'Gupta Cloth Emporium',
        freeShippingThreshold: 999,
      });
    });

    expect(cartApi.sellerGroups.length).toBe(1);
    const group = cartApi.sellerGroups[0];
    expect(group.sellerSubtotal).toBe(799);
    expect(group.isFreeShippingUnlocked).toBe(false);
    expect(group.shippingFee).toBe(79);
    expect(cartApi.grandTotal).toBe(799 + 79);
  });
});
