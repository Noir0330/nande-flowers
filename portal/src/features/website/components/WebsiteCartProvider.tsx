"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import {
  addCartItem,
  CART_MESSAGE_STORAGE_KEY,
  CART_STORAGE_KEY,
  type CartItem,
  cartSubtotal,
  restoreCart,
  restoreCartMessage,
  updateCartQuantity,
} from "../lib/cart";

type CartState = { items: CartItem[]; message: string };
type CartContextValue = CartState & {
  ready: boolean;
  count: number;
  subtotal: number;
  addItem: (item: CartItem) => void;
  changeQuantity: (key: string, quantity: number) => void;
  setMessage: (message: string) => void;
};
const CartContext = createContext<CartContextValue | null>(null);

export function useWebsiteCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("Website cart provider is missing");
  return cart;
}

export function WebsiteCartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>({ items: [], message: "" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      const items = restoreCart(stored ? JSON.parse(stored) : []);
      const message = items.length
        ? restoreCartMessage(localStorage.getItem(CART_MESSAGE_STORAGE_KEY))
        : "";
      setCart({ items, message });
    } catch {
      // Browsing and the cart still work when storage is unavailable.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart.items));
      if (cart.message) localStorage.setItem(CART_MESSAGE_STORAGE_KEY, cart.message);
      else localStorage.removeItem(CART_MESSAGE_STORAGE_KEY);
    } catch {
      // Keep the current cart in memory if persistence is unavailable.
    }
  }, [cart, ready]);

  return (
    <CartContext.Provider
      value={{
        ...cart,
        ready,
        count: cart.items.reduce((sum, item) => sum + item.quantity, 0),
        subtotal: cartSubtotal(cart.items),
        addItem: (item) =>
          setCart((current) => ({ ...current, items: addCartItem(current.items, item) })),
        changeQuantity: (key, quantity) =>
          setCart((current) => {
            const items = updateCartQuantity(current.items, key, quantity);
            return { items, message: items.length ? current.message : "" };
          }),
        setMessage: (message) =>
          setCart((current) => ({ ...current, message: restoreCartMessage(message) })),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
