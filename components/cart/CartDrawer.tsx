"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart/CartProvider";
import { formatRupiah } from "@/lib/format";

export default function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    closeCart,
    error,
    isLoading,
    isItemPending,
    isOpen,
    refreshCart,
    removeItem,
    updateItemQty,
  } = useCart();
  const items = cart?.items ?? [];
  const itemCount = cart?.total_items ?? 0;
  const subtotal = cart?.total_amount ?? 0;
  const hasPendingItem = items.some((item) => isItemPending(item.id));

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeCart();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeCart, isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-textmain/50" onClick={closeCart} />

      <aside
        aria-label="Keranjang Belanja"
        className="fixed inset-y-0 right-0 z-50 flex h-screen w-full max-w-[420px] flex-col border-l border-borderline bg-surface shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-borderline bg-surface px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-headline text-[18px] leading-tight font-bold text-textmain">
              Keranjang Belanja
            </h2>
            <span className="rounded-full bg-badgeblue px-2.5 py-0.5 text-xs font-bold text-primary">
              ({itemCount} Item)
            </span>
          </div>

          <button
            type="button"
            aria-label="Tutup Keranjang"
            onClick={closeCart}
            className="interactive press rounded-lg p-1.5 text-textmuted hover:bg-pillsubtle hover:text-textmain"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-center text-textmuted">
              <span className="material-symbols-outlined text-[32px] text-border-subtle">
                progress_activity
              </span>
              <div>
                <div className="font-headline text-[14px] font-bold text-textmain">
                  Memuat keranjang...
                </div>
                <p className="mt-1 text-[12px]">Mohon tunggu sebentar.</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-4 text-center">
              <div className="rounded-full bg-rose-50 p-3 text-rose-600">
                <span className="material-symbols-outlined text-[24px]">error</span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-textmain">
                  Keranjang belum bisa dimuat
                </div>
                <p className="mt-1 max-w-[260px] text-[12px] leading-relaxed text-textmuted">
                  {error}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void refreshCart()}
                className="interactive press rounded-[6px] bg-primary px-3.5 py-2 text-[12px] font-bold text-white hover:bg-primary-hover"
              >
                Coba Lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-4 text-center">
              <div className="rounded-full bg-pillsubtle p-3 text-border-subtle">
                <span className="material-symbols-outlined text-[24px]">shopping_cart</span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-textmain">
                  Keranjang masih kosong
                </div>
                <p className="mt-1 max-w-[260px] text-[12px] leading-relaxed text-textmuted">
                  Tambahkan produk dari katalog untuk mulai membuat pesanan.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {items.map((item) => (
                (() => {
                  const isPending = isItemPending(item.id);

                  return (
                    <div
                      key={item.id}
                      className="flex gap-3 rounded-[8px] border border-borderline bg-surface p-3"
                    >
                      <div className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[6px] bg-pillsubtle text-border-subtle">
                        <span className="material-symbols-outlined text-[24px]">image</span>
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <span className="mb-1 inline-block rounded bg-badgeblue px-2 py-0.5 text-[11px] font-medium text-primary">
                            Produk
                          </span>
                          <h3
                            className="line-clamp-2 min-w-0 break-words font-headline text-[14px] leading-tight font-bold text-textmain"
                            title={item.product_name}
                          >
                            {item.product_name}
                          </h3>
                          <div className="mt-0.5 text-[14px] font-bold text-primary">
                            {formatRupiah(item.unit_price)}
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between border-t border-pillsubtle pt-2">
                          <div className="flex h-8 w-24 items-center overflow-hidden rounded-[6px] border border-border-subtle bg-surface text-sm">
                            <button
                              type="button"
                              aria-label="Kurangi jumlah"
                              disabled={isPending || item.qty <= 1}
                              onClick={() => updateItemQty(item.id, item.qty - 1)}
                              className="interactive flex h-full w-7 items-center justify-center text-textmuted hover:bg-pillsubtle disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                remove
                              </span>
                            </button>

                            <span className="flex flex-1 select-none items-center justify-center text-center text-sm font-bold text-textmain">
                              {item.qty}
                            </span>

                            <button
                              type="button"
                              aria-label="Tambah jumlah"
                              disabled={isPending}
                              onClick={() => updateItemQty(item.id, item.qty + 1)}
                              className="interactive flex h-full w-7 items-center justify-center text-textmuted hover:bg-pillsubtle disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                add
                              </span>
                            </button>
                          </div>

                          <button
                            type="button"
                            aria-label="Hapus produk"
                            disabled={isPending}
                            onClick={() => void removeItem(item.id)}
                            className="interactive press rounded-[6px] p-1.5 text-[#991B1B] hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !error ? (
          <div className="shrink-0 border-t border-borderline bg-surface p-5">
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="text-[14px] text-textmuted">
                Subtotal ({itemCount} Produk)
              </span>
              <span className="text-right font-headline text-[18px] font-bold text-textmain">
                {formatRupiah(subtotal)}
              </span>
            </div>
            <p className="mb-4 text-[12px] leading-normal text-textmuted">
              Harga belum termasuk PPN dan biaya pengiriman jika ada.
            </p>
            <button
              type="button"
              disabled={hasPendingItem}
              onClick={() => {
                closeCart();
                router.push("/checkout");
              }}
              className="interactive press flex h-10 w-full items-center justify-center rounded-[6px] bg-primary text-sm font-bold text-white shadow-sm hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Lanjut ke Checkout
            </button>
          </div>
        ) : null}
      </aside>
    </>
  );
}
