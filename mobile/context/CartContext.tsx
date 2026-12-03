import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
} from 'react';
import { CartItemDto, CartSellerGroupDto } from '@/api/types';
import { storage } from '@/services/storage';

export interface AddToCartInput {
  productId: string;
  variantId?: string;
  productTitle: string;
  sku?: string;
  size: string;
  color?: string;
  unitPrice: number;
  imageUrl?: string;
  sellerId: string;
  sellerName: string;
  freeShippingThreshold?: number;
  quantity?: number;
}

interface CartContextType {
  items: CartItemDto[];
  sellerGroups: CartSellerGroupDto[];
  totalItemsCount: number;
  grandTotal: number;
  addToCart: (input: AddToCartInput) => void;
  updateQuantity: (sellerId: string, itemId: string, change: number) => void;
  removeItem: (sellerId: string, itemId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const DEFAULT_FREE_SHIPPING_THRESHOLD = 999;
const DEFAULT_FLAT_SHIPPING_FEE = 79;

interface StoredCartItem extends CartItemDto {
  sellerId: string;
  sellerName: string;
  freeShippingThreshold: number;
}

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Start with completely empty cart per user requirement
  const [cartItems, setCartItems] = useState<StoredCartItem[]>([]);

  // Bootstrap cart from storage on startup & clean any old legacy/broken keys
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        await storage.clearLegacyCartData();
        const saved = await storage.getCart<StoredCartItem[]>();
        if (isMounted && saved && Array.isArray(saved)) {
          // Strictly validate stored items to avoid any phantom/corrupt entries
          const validItems = saved.filter(
            (item) =>
              item &&
              typeof item.id === 'string' &&
              typeof item.productId === 'string' &&
              typeof item.unitPrice === 'number' &&
              typeof item.quantity === 'number' &&
              item.quantity > 0
          );
          setCartItems(validItems);
        }
      } catch {
        // Fallback to empty on any read errors
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const addToCart = (input: AddToCartInput) => {
    const qtyToAdd = input.quantity ?? 1;
    const size = (input.size || 'M').trim();
    const color = (input.color || 'Standard').trim();
    const variantId = input.variantId || `${input.productId}-${size}-${color}`;
    const sku = input.sku || `${input.productId.slice(0, 4).toUpperCase()}-${size}`;

    setCartItems((prev) => {
      // Unambiguous item identity: same product, same size, same color
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === input.productId &&
          item.size === size &&
          item.color === color
      );

      let nextItems: StoredCartItem[];

      if (existingIndex >= 0) {
        // Increment existing item quantity; DO NOT duplicate line items
        nextItems = prev.map((item, idx) => {
          if (idx !== existingIndex) return item;
          const newQty = item.quantity + qtyToAdd;
          return {
            ...item,
            quantity: newQty,
            itemTotal: newQty * item.unitPrice,
          };
        });
      } else {
        // Create a new separate line item
        const newItem: StoredCartItem = {
          id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          productId: input.productId,
          variantId,
          productTitle: input.productTitle,
          sku,
          size,
          color,
          unitPrice: input.unitPrice,
          quantity: qtyToAdd,
          itemTotal: input.unitPrice * qtyToAdd,
          availableStock: 20,
          isAvailable: true,
          imageUrl: input.imageUrl,
          sellerId: input.sellerId,
          sellerName: input.sellerName,
          freeShippingThreshold: input.freeShippingThreshold ?? DEFAULT_FREE_SHIPPING_THRESHOLD,
        };
        nextItems = [...prev, newItem];
      }

      storage.saveCart(nextItems).catch(() => {});
      return nextItems;
    });
  };

  const updateQuantity = (sellerId: string, itemId: string, change: number) => {
    setCartItems((prev) => {
      const nextItems = prev
        .map((item) => {
          if (item.id !== itemId) return item;
          const nextQty = item.quantity + change;
          if (nextQty <= 0) return null;
          return {
            ...item,
            quantity: nextQty,
            itemTotal: nextQty * item.unitPrice,
          };
        })
        .filter(Boolean) as StoredCartItem[];

      storage.saveCart(nextItems).catch(() => {});
      return nextItems;
    });
  };

  const removeItem = (sellerId: string, itemId: string) => {
    setCartItems((prev) => {
      const nextItems = prev.filter((item) => item.id !== itemId);
      storage.saveCart(nextItems).catch(() => {});
      return nextItems;
    });
  };

  const clearCart = () => {
    setCartItems([]);
    storage.clearCart().catch(() => {});
  };

  // Group items by verified artisan seller with independent shipping calculations
  const sellerGroups = useMemo<CartSellerGroupDto[]>(() => {
    const groupsMap = new Map<string, {
      sellerId: string;
      sellerName: string;
      freeShippingThreshold: number;
      items: CartItemDto[];
    }>();

    for (const item of cartItems) {
      if (!groupsMap.has(item.sellerId)) {
        groupsMap.set(item.sellerId, {
          sellerId: item.sellerId,
          sellerName: item.sellerName,
          freeShippingThreshold: item.freeShippingThreshold,
          items: [],
        });
      }
      groupsMap.get(item.sellerId)!.items.push({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        productTitle: item.productTitle,
        sku: item.sku,
        size: item.size,
        color: item.color,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        itemTotal: item.itemTotal,
        availableStock: item.availableStock,
        isAvailable: item.isAvailable,
        imageUrl: item.imageUrl,
      });
    }

    return Array.from(groupsMap.values()).map((g) => {
      const subtotal = g.items.reduce((sum, it) => sum + it.itemTotal, 0);
      const isFreeShippingUnlocked = subtotal >= g.freeShippingThreshold;
      const shippingFee = isFreeShippingUnlocked ? 0 : DEFAULT_FLAT_SHIPPING_FEE;
      const amountRemaining = isFreeShippingUnlocked ? 0 : g.freeShippingThreshold - subtotal;

      return {
        sellerId: g.sellerId,
        sellerName: g.sellerName,
        sellerSubtotal: subtotal,
        shippingFee,
        freeShippingThreshold: g.freeShippingThreshold,
        amountRemainingForFreeShipping: amountRemaining,
        isFreeShippingUnlocked,
        items: g.items,
      };
    });
  }, [cartItems]);

  const totalItemsCount = useMemo(() => {
    return cartItems.reduce((sum, it) => sum + it.quantity, 0);
  }, [cartItems]);

  const grandTotal = useMemo(() => {
    return sellerGroups.reduce(
      (sum, group) => sum + group.sellerSubtotal + group.shippingFee,
      0
    );
  }, [sellerGroups]);

  return (
    <CartContext.Provider
      value={{
        items: cartItems,
        sellerGroups,
        totalItemsCount,
        grandTotal,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
