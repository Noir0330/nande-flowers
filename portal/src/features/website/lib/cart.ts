import { getProduct } from "../data/catalog";

// A new catalog/currency must not restore selections from the former reference catalog.
export const CART_STORAGE_KEY = "nande:public-cart:mnt:v2";
export const CART_MESSAGE_STORAGE_KEY = `${CART_STORAGE_KEY}:message`;
export const MAX_CART_QUANTITY = 99;
export const MAX_CART_MESSAGE_LENGTH = 200;

export function restoreCartMessage(value: unknown) {
  return typeof value === "string" ? value.slice(0, MAX_CART_MESSAGE_LENGTH) : "";
}

export type CartItem = {
  productSlug: string;
  variantId: string;
  quantity: number;
  giftNote: string;
};

export function cartItemKey(item: Pick<CartItem, "productSlug" | "variantId" | "giftNote">) {
  return JSON.stringify([item.productSlug, item.variantId, item.giftNote]);
}

export function addCartItem(items: CartItem[], item: CartItem): CartItem[] {
  const product = getProduct(item.productSlug);
  if (!product?.variants.some((variant) => variant.id === item.variantId)) return items;
  if (!Number.isInteger(item.quantity) || item.quantity <= 0) return items;
  const next = { ...item, giftNote: item.giftNote.trim().slice(0, 200) };
  const key = cartItemKey(next);
  const existing = items.find((entry) => cartItemKey(entry) === key);
  if (existing) {
    return items.map((entry) =>
      cartItemKey(entry) === key
        ? { ...entry, quantity: Math.min(MAX_CART_QUANTITY, entry.quantity + next.quantity) }
        : entry,
    );
  }
  return [...items, { ...next, quantity: Math.min(MAX_CART_QUANTITY, next.quantity) }];
}

export function updateCartQuantity(items: CartItem[], key: string, quantity: number): CartItem[] {
  if (!Number.isInteger(quantity) || quantity < 0) return items;
  if (quantity === 0) return items.filter((item) => cartItemKey(item) !== key);
  return items.map((item) =>
    cartItemKey(item) === key ? { ...item, quantity: Math.min(MAX_CART_QUANTITY, quantity) } : item,
  );
}

/** Stored records contain selections only; prices always come from the local catalog. */
export function restoreCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value.reduce<CartItem[]>((items, entry: unknown) => {
    if (!entry || typeof entry !== "object") return items;
    const item = entry as Record<string, unknown>;
    if (
      typeof item.productSlug !== "string" ||
      typeof item.variantId !== "string" ||
      typeof item.quantity !== "number" ||
      typeof item.giftNote !== "string"
    )
      return items;
    return addCartItem(items, {
      productSlug: item.productSlug,
      variantId: item.variantId,
      quantity: item.quantity,
      giftNote: item.giftNote,
    });
  }, []);
}

export function cartSubtotal(items: CartItem[]) {
  return items.reduce((total, item) => {
    const variant = getProduct(item.productSlug)?.variants.find(
      (option) => option.id === item.variantId,
    );
    return total + (variant?.price ?? 0) * item.quantity;
  }, 0);
}
