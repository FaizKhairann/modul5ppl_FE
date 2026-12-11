import type { Metadata } from "next";
import { CartProvider } from "@/components/cart/CartProvider";
import CheckoutView from "@/components/checkout/CheckoutView";

export const metadata: Metadata = {
  title: "Checkout — Araya System",
  description:
    "Ringkasan dan konfirmasi pesanan katalog Araya System Universitas Pasundan",
};

export default function CheckoutPage() {
  return (
    <CartProvider>
      <CheckoutView />
    </CartProvider>
  );
}

