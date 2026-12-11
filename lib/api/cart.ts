import { apiClient } from "@/lib/api/client";
import type { ApiSuccess, Cart } from "@/lib/types/api";

export async function getCart(): Promise<Cart> {
  const response = await apiClient.get<ApiSuccess<Cart>>("/cart");
  return response.data.data;
}

export async function addCartItem(productId: string, qty = 1) {
  await apiClient.post<ApiSuccess<unknown>>("/cart/items", {
    product_id: productId,
    qty,
  });
}

export async function updateCartItemQty(itemId: number, qty: number) {
  await apiClient.patch<ApiSuccess<unknown>>(`/cart/items/${itemId}`, {
    qty,
  });
}

export async function removeCartItem(itemId: number) {
  await apiClient.delete<ApiSuccess<unknown>>(`/cart/items/${itemId}`);
}

// shortcut: belum kirim header Authorization dan tidak memparse response body, pasang token & schema saat auth M1 dan response checkout M5 final.
export async function checkoutCart() {
  await apiClient.post("/cart/checkout", { source: "website" });
}
