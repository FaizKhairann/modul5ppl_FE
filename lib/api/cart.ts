import { apiClient } from "@/lib/api/client";
import { normalizeCheckoutResult } from "@/lib/api/track";
import type {
  ApiSuccess,
  Cart,
  CheckoutPayload,
  CheckoutResult,
} from "@/lib/types/api";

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

// shortcut: guest checkout tanpa header Authorization (sesuai mode guest M5); response dinormalisasi defensif sampai schema 201 final.
export async function checkoutCart(
  payload: CheckoutPayload = {},
): Promise<CheckoutResult> {
  const response = await apiClient.post<unknown>("/cart/checkout", {
    ...payload,
    source: payload.source ?? "website",
  });
  return normalizeCheckoutResult(response.data);
}
