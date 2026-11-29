"use client";

import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  addCartItem,
  getCart,
  removeCartItem,
  updateCartItemQty,
} from "@/lib/api/cart";
import { getApiErrorMessage } from "@/lib/api/client";
import type { Cart, CartItem } from "@/lib/types/api";

type ToastTone = "success" | "error";

interface ToastState {
  title: string;
  message: string;
  tone: ToastTone;
}

interface CartContextValue {
  cart: Cart | null;
  error: string | null;
  isLoading: boolean;
  isOpen: boolean;
  addItem: (
    productId: string,
    qty: number,
    productName: string,
    unitPrice: number | string,
  ) => Promise<void>;
  closeCart: () => void;
  isItemPending: (itemId: number) => boolean;
  isProductPending: (productId: string) => boolean;
  openCart: () => void;
  refreshCart: () => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  updateItemQty: (itemId: number, qty: number) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

interface CartProviderProps {
  children: ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [pendingItemIds, setPendingItemIds] = useState<number[]>([]);
  const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isToastLeaving, setIsToastLeaving] = useState(false);
  const leaveTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const qtyTimersRef = useRef<Map<number, number>>(new Map());
  const queuedQtyRef = useRef<Map<number, number>>(new Map());
  const reconcileTimerRef = useRef<number | null>(null);
  const tempItemIdRef = useRef(-1);

  function updatePendingIds<T extends number | string>(
    value: T,
    setState: Dispatch<SetStateAction<T[]>>,
    shouldAdd: boolean,
  ) {
    setState((current) => {
      const exists = current.includes(value);

      if (shouldAdd && !exists) {
        return [...current, value];
      }

      if (!shouldAdd && exists) {
        return current.filter((item) => item !== value);
      }

      return current;
    });
  }

  function clearReconcileTimer() {
    if (reconcileTimerRef.current) {
      window.clearTimeout(reconcileTimerRef.current);
      reconcileTimerRef.current = null;
    }
  }

  function clearToastTimers() {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }

    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  }

  function showToast(title: string, message: string, tone: ToastTone) {
    clearToastTimers();
    setIsToastLeaving(false);
    setToast({ title, message, tone });
  }

  function hasPendingWork() {
    return (
      qtyTimersRef.current.size > 0 ||
      pendingItemIds.length > 0 ||
      pendingProductIds.length > 0
    );
  }

  function scheduleReconcile() {
    clearReconcileTimer();

    reconcileTimerRef.current = window.setTimeout(() => {
      if (hasPendingWork()) {
        scheduleReconcile();
        return;
      }

      void syncCart(false);
    }, 250);
  }

  function updateCartState(updater: (current: Cart) => Cart) {
    setCart((current) => (current ? updater(current) : current));
  }

  function preserveItemOrder(nextCart: Cart, previousCart: Cart | null) {
    if (!previousCart || previousCart.items.length === 0 || nextCart.items.length <= 1) {
      return nextCart;
    }

    const previousIndexes = new Map(
      previousCart.items.map((item, index) => [item.product_id, index]),
    );

    const orderedItems = [...nextCart.items].sort((firstItem, secondItem) => {
      const firstIndex = previousIndexes.get(firstItem.product_id);
      const secondIndex = previousIndexes.get(secondItem.product_id);

      if (firstIndex === undefined && secondIndex === undefined) {
        return 0;
      }

      if (firstIndex === undefined) {
        return 1;
      }

      if (secondIndex === undefined) {
        return -1;
      }

      return firstIndex - secondIndex;
    });

    return {
      ...nextCart,
      items: orderedItems,
    };
  }

  function applyQtyChange(currentCart: Cart, itemId: number, qty: number) {
    const currentItem = currentCart.items.find((item) => item.id === itemId);

    if (!currentItem || currentItem.qty === qty) {
      return currentCart;
    }

    const qtyDelta = qty - currentItem.qty;
    const amountDelta = qtyDelta * Number(currentItem.unit_price);

    return {
      ...currentCart,
      items: currentCart.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              qty,
              subtotal: qty * Number(item.unit_price),
            }
          : item,
      ),
      badge_count: Math.max(0, currentCart.badge_count + qtyDelta),
      total_items: Math.max(0, currentCart.total_items + qtyDelta),
      total_amount: Math.max(0, currentCart.total_amount + amountDelta),
    };
  }

  function applyItemRemoval(currentCart: Cart, itemId: number) {
    const currentItem = currentCart.items.find((item) => item.id === itemId);

    if (!currentItem) {
      return currentCart;
    }

    return {
      ...currentCart,
      items: currentCart.items.filter((item) => item.id !== itemId),
      badge_count: Math.max(0, currentCart.badge_count - currentItem.qty),
      total_items: Math.max(0, currentCart.total_items - currentItem.qty),
      total_amount: Math.max(0, currentCart.total_amount - currentItem.subtotal),
    };
  }

  function applyItemAddition(
    currentCart: Cart,
    productId: string,
    qty: number,
    productName: string,
    unitPrice: number | string,
  ) {
    const normalizedPrice = Number(unitPrice);
    const existingItem = currentCart.items.find((item) => item.product_id === productId);

    if (existingItem) {
      return applyQtyChange(currentCart, existingItem.id, existingItem.qty + qty);
    }

    const nextItem: CartItem = {
      id: tempItemIdRef.current,
      product_id: productId,
      product_name: productName,
      unit_price: normalizedPrice,
      qty,
      subtotal: normalizedPrice * qty,
      is_active: true,
    };
    tempItemIdRef.current -= 1;

    return {
      ...currentCart,
      items: [nextItem, ...currentCart.items],
      badge_count: currentCart.badge_count + qty,
      total_items: currentCart.total_items + qty,
      total_amount: currentCart.total_amount + nextItem.subtotal,
    };
  }

  async function syncCart(showSpinner = false) {
    if (showSpinner) {
      setIsLoading(true);
    }

    try {
      const nextCart = await getCart();
      setCart((current) => preserveItemOrder(nextCart, current));
      setError(null);
    } catch (nextError) {
      setError(getApiErrorMessage(nextError));
    } finally {
      if (showSpinner) {
        setIsLoading(false);
      }
    }
  }

  async function refreshCart() {
    await syncCart(true);
  }

  async function rollbackCart() {
    try {
      await syncCart(false);
    } catch {
      // Tidak ada rollback lain selain mencoba sync ulang dari server.
    }
  }

  async function addItem(
    productId: string,
    qty: number,
    productName: string,
    unitPrice: number | string,
  ) {
    updatePendingIds(productId, setPendingProductIds, true);
    updateCartState((currentCart) =>
      applyItemAddition(currentCart, productId, qty, productName, unitPrice),
    );

    try {
      await addCartItem(productId, qty);
      showToast(
        "Berhasil Ditambahkan",
        `${productName} dimasukkan ke keranjang.`,
        "success",
      );
    } catch (nextError) {
      showToast(
        "Keranjang Gagal Diperbarui",
        getApiErrorMessage(nextError),
        "error",
      );
      await rollbackCart();
    } finally {
      updatePendingIds(productId, setPendingProductIds, false);
      scheduleReconcile();
    }
  }

  function updateItemQty(itemId: number, qty: number) {
    updateCartState((currentCart) => applyQtyChange(currentCart, itemId, qty));
    queuedQtyRef.current.set(itemId, qty);

    const existingTimer = qtyTimersRef.current.get(itemId);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }

    const nextTimer = window.setTimeout(() => {
      qtyTimersRef.current.delete(itemId);
      updatePendingIds(itemId, setPendingItemIds, true);

      void (async () => {
        try {
          const nextQty = queuedQtyRef.current.get(itemId);

          if (typeof nextQty !== "number") {
            return;
          }

          await updateCartItemQty(itemId, nextQty);
        } catch (nextError) {
          showToast(
            "Keranjang Gagal Diperbarui",
            getApiErrorMessage(nextError),
            "error",
          );
          await rollbackCart();
        } finally {
          queuedQtyRef.current.delete(itemId);
          updatePendingIds(itemId, setPendingItemIds, false);
          scheduleReconcile();
        }
      })();
    }, 280);

    qtyTimersRef.current.set(itemId, nextTimer);
  }

  async function removeItem(itemId: number) {
    updatePendingIds(itemId, setPendingItemIds, true);
    updateCartState((currentCart) => applyItemRemoval(currentCart, itemId));

    try {
      await removeCartItem(itemId);
    } catch (nextError) {
      showToast(
        "Keranjang Gagal Diperbarui",
        getApiErrorMessage(nextError),
        "error",
      );
      await rollbackCart();
    } finally {
      updatePendingIds(itemId, setPendingItemIds, false);
      scheduleReconcile();
    }
  }

  useEffect(() => {
    let isActive = true;
    const qtyTimers = qtyTimersRef.current;

    async function loadCart() {
      setIsLoading(true);

      try {
        const nextCart = await getCart();

        if (!isActive) {
          return;
        }

        setCart((current) => preserveItemOrder(nextCart, current));
        setError(null);
      } catch (nextError) {
        if (!isActive) {
          return;
        }

        setError(getApiErrorMessage(nextError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadCart();

    return () => {
      isActive = false;
      clearToastTimers();
      clearReconcileTimer();
      qtyTimers.forEach((timer) => window.clearTimeout(timer));
      qtyTimers.clear();
    };
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }

    leaveTimerRef.current = window.setTimeout(() => {
      setIsToastLeaving(true);
    }, 2600);

    clearTimerRef.current = window.setTimeout(() => {
      setToast(null);
      setIsToastLeaving(false);
    }, 3000);

    return () => {
      clearToastTimers();
    };
  }, [toast]);

  return (
    <CartContext.Provider
      value={{
        cart,
        error,
        isLoading,
        isOpen,
        addItem,
        closeCart: () => setIsOpen(false),
        isItemPending: (itemId) => pendingItemIds.includes(itemId),
        isProductPending: (productId) => pendingProductIds.includes(productId),
        openCart: () => setIsOpen(true),
        refreshCart,
        removeItem,
        updateItemQty,
      }}
    >
      {children}

      {toast ? (
        <div
          role="alert"
          aria-live="polite"
          className={`fixed top-20 right-6 z-[60] flex w-[340px] items-center gap-3 rounded-[8px] border-l-4 px-4 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.12)] ${
            toast.tone === "success"
              ? "border-l-emerald-600 bg-emerald-50 text-emerald-800"
              : "border-l-rose-600 bg-rose-50 text-rose-800"
          } ${isToastLeaving ? "toast-exit" : "toast-enter"}`}
        >
          <div className="shrink-0">
            {toast.tone === "success" ? (
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-5 w-5 text-emerald-600"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              </svg>
            ) : (
              <span className="material-symbols-outlined text-[20px] text-rose-600">
                error
              </span>
            )}
          </div>

          <div className="flex flex-1 flex-col gap-0.5">
            <div className="font-headline text-[14px] leading-tight font-bold">
              {toast.title}
            </div>
            <div className="font-body text-[12px] leading-normal">
              {toast.message}
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => {
              clearToastTimers();
              setToast(null);
              setIsToastLeaving(false);
            }}
            className="interactive shrink-0 rounded p-0.5 hover:opacity-75"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      ) : null}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }

  return context;
}
