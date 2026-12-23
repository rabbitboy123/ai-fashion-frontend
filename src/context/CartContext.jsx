import React, { createContext, useState, useEffect, useCallback } from 'react';
import cartService from '@/services/cartService';
import { useAuth } from '@/hooks/useAuth';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [cart, setCart] = useState({ items: [], totalQuantity: 0, totalAmount: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const refreshCart = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await cartService.getCart();
      const items = data.items || [];
      const totalQuantity = data.totalQuantity ?? items.reduce((sum, i) => sum + (i.quantity || 0), 0);
      const totalAmount = data.totalAmount ?? items.reduce((sum, i) => sum + (i.unitPrice || 0) * (i.quantity || 0), 0);
      setCart({ items, totalQuantity, totalAmount });
    } catch (err) {
      console.warn('Lỗi khi đồng bộ giỏ hàng:', err);
      setError(err?.response?.data?.message || 'Không thể đồng bộ giỏ hàng.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Đồng bộ giỏ hàng khi mount hoặc trạng thái đăng nhập thay đổi
  useEffect(() => {
    let isMounted = true;

    if (authLoading) return;

    if (!isAuthenticated) {
      queueMicrotask(() => {
        if (isMounted) {
          setCart(cartService.getGuestCart());
        }
      });
      return;
    }

    const syncCart = async () => {
      try {
        const data = await cartService.getCart();
        if (isMounted) {
          const items = data.items || [];
          const totalQuantity =
            data.totalQuantity ?? items.reduce((sum, i) => sum + (i.quantity || 0), 0);
          const totalAmount =
            data.totalAmount ??
            items.reduce((sum, i) => sum + (i.unitPrice || 0) * (i.quantity || 0), 0);
          setCart({ items, totalQuantity, totalAmount });
        }
      } catch (err) {
        console.warn('Lỗi khi đồng bộ giỏ hàng ban đầu:', err);
        if (isMounted) {
          setError(err?.response?.data?.message || 'Không thể tải giỏ hàng từ máy chủ. Vui lòng thử lại.');
        }
      }
    };

    syncCart();

    const handleLogout = () => {
      if (isMounted) {
        setCart({ items: [], totalQuantity: 0, totalAmount: 0 });
      }
    };

    window.addEventListener('bespoke_logout', handleLogout);

    return () => {
      isMounted = false;
      window.removeEventListener('bespoke_logout', handleLogout);
    };
  }, [isAuthenticated, authLoading]);

  /**
   * Thêm sản phẩm biến thể vào giỏ
   * @param {Object} variant - Object ProductVariant { id, sizeName, colorName, stockQuantity, additionalPrice, ... }
   * @param {Object} product - Object Product { id, name, price, imageUrl, brand, ... }
   * @param {number} quantity - Số lượng cần thêm
   */
  const addToCart = useCallback(
    async (variant, product, quantity = 1) => {
      setLoading(true);
      setError(null);
      try {
        const unitPrice =
          Number(product?.price || 0) + Number(variant?.additionalPrice || 0);

        const fallbackData = {
          id: variant?.id,
          productId: product?.id,
          productName: product?.name,
          sizeName: variant?.sizeName,
          colorName: variant?.colorName,
          unitPrice,
          imageUrl: variant?.imageUrl || product?.imageUrl,
          brand: product?.brand || 'Bespoke Atelier',
        };

        const updated = await cartService.addToCart(variant?.id, quantity, fallbackData);
        if (updated) {
          const items = updated.items || [];
          const totalQuantity =
            updated.totalQuantity ?? items.reduce((sum, i) => sum + (i.quantity || 0), 0);
          const totalAmount =
            updated.totalAmount ??
            items.reduce((sum, i) => sum + (i.unitPrice || 0) * (i.quantity || 0), 0);
          setCart({ items, totalQuantity, totalAmount });
        } else {
          await refreshCart();
        }
        return true;
      } catch (err) {
        console.error('Lỗi khi thêm vào giỏ hàng:', err);
        const msg = err?.response?.data?.message || 'Không thể thêm sản phẩm vào giỏ hàng.';
        setError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    [refreshCart]
  );

  /** Chỉ hiển thị số lượng mới sau khi API xác nhận. */
  const updateQuantity = useCallback(
    async (itemId, quantity) => {
      if (quantity < 1) return;
      setError(null);
      try {
        const updated = await cartService.updateCartItem(itemId, quantity);
        if (updated && updated.items) {
          const items = updated.items || [];
          const totalQuantity =
            updated.totalQuantity ?? items.reduce((sum, i) => sum + (i.quantity || 0), 0);
          const totalAmount =
            updated.totalAmount ??
            items.reduce((sum, i) => sum + (i.unitPrice || 0) * (i.quantity || 0), 0);
          setCart({ items, totalQuantity, totalAmount });
        }
      } catch (err) {
        console.error('Lỗi khi cập nhật số lượng:', err);
        setError(err?.response?.data?.message || 'Không thể cập nhật số lượng. Vui lòng thử lại.');
      }
    },
    []
  );

  /** Chỉ xóa khỏi giao diện sau khi API xác nhận. */
  const removeFromCart = useCallback(
    async (itemId) => {
      setError(null);
      try {
        const updated = await cartService.removeCartItem(itemId);
        if (updated && updated.items) {
          const items = updated.items || [];
          const totalQuantity =
            updated.totalQuantity ?? items.reduce((sum, i) => sum + (i.quantity || 0), 0);
          const totalAmount =
            updated.totalAmount ??
            items.reduce((sum, i) => sum + (i.unitPrice || 0) * (i.quantity || 0), 0);
          setCart({ items, totalQuantity, totalAmount });
        }
      } catch (err) {
        console.error('Lỗi khi xóa khỏi giỏ hàng:', err);
        setError(err?.response?.data?.message || 'Không thể xóa sản phẩm. Vui lòng thử lại.');
      }
    },
    []
  );

  /**
   * Xóa sạch giỏ hàng (khi đặt hàng thành công)
   */
  const clearCart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await cartService.clearCart();
      setCart({ items: [], totalQuantity: 0, totalAmount: 0 });
    } catch (err) {
      console.error('Lỗi khi dọn giỏ hàng:', err);
      setError(err?.response?.data?.message || 'Không thể xóa giỏ hàng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  // POST tạo đơn đã dọn giỏ trên backend; chỉ đồng bộ trạng thái hiển thị sau khi thành công.
  const clearCartLocal = useCallback(() => {
    setCart({ items: [], totalQuantity: 0, totalAmount: 0 });
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        error,
        totalQuantity: cart.totalQuantity,
        totalAmount: cart.totalAmount,
        items: cart.items,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        clearCartLocal,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export default CartContext;
