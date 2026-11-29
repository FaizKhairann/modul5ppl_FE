"use client";

import { useCart } from "@/components/cart/CartProvider";

export default function CartButton() {
  const { cart, openCart } = useCart();
  const badgeCount = cart?.badge_count ?? 0;

  return (
    <button
      type="button"
      aria-label="Keranjang Belanja"
      onClick={openCart}
      className="interactive press relative rounded-lg p-2 text-textmain hover:bg-pillsubtle"
    >
      <span className="material-symbols-outlined text-[22px]">shopping_cart</span>

      {badgeCount > 0 ? (
        <span className="absolute -top-1 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface">
          {badgeCount > 99 ? "99+" : badgeCount}
        </span>
      ) : null}
    </button>
  );
}
