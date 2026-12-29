import type { Metadata } from "next";
import { websiteCopy } from "@/features/website/data/copy";
import { CartScreen } from "@/features/website/screens/CartScreen";

export const metadata: Metadata = { title: websiteCopy.cart.title, robots: { index: false } };

export default function CartPage() {
  return <CartScreen />;
}
