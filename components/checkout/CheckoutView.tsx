"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { checkoutCart } from "@/lib/api/cart";
import { getApiErrorFields, getApiErrorMessage } from "@/lib/api/client";
import { formatRupiah } from "@/lib/format";
import type { Cart, CheckoutResult } from "@/lib/types/api";

interface GuestFormValues {
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
}

type GuestFieldErrors = Partial<Record<keyof GuestFormValues, string>>;

const initialGuestValues: GuestFormValues = {
  customer_name: "",
  customer_phone: "",
  shipping_address: "",
};

export default function CheckoutView() {
  const router = useRouter();
  const formId = useId();
  const { cart, error, isLoading, refreshCart } = useCart();
  const [guestValues, setGuestValues] =
    useState<GuestFormValues>(initialGuestValues);
  const [fieldErrors, setFieldErrors] = useState<GuestFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [successSnapshot, setSuccessSnapshot] = useState<Cart | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResult | null>(
    null,
  );
  const submittingRef = useRef(false);

  function handleGuestChange(
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;
    setGuestValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setCheckoutError(null);
  }

  function validateGuestForm(values: GuestFormValues): GuestFieldErrors {
    const nextErrors: GuestFieldErrors = {};

    if (!values.customer_name.trim()) {
      nextErrors.customer_name = "Nama lengkap pemesan wajib diisi.";
    }

    const phone = values.customer_phone.trim();
    if (!phone) {
      nextErrors.customer_phone = "Nomor telepon / WhatsApp wajib diisi.";
    } else if (!/^[+\d][\d\s-]{7,18}$/.test(phone)) {
      nextErrors.customer_phone = "Format nomor telepon / WhatsApp belum valid.";
    }

    if (!values.shipping_address.trim()) {
      nextErrors.shipping_address =
        "Alamat pengiriman atau catatan pengambilan wajib diisi.";
    }

    return nextErrors;
  }

  async function handleCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    if (!cart || cart.items.length === 0) {
      setCheckoutError(
        "Keranjang masih kosong. Tambahkan produk dari katalog terlebih dahulu.",
      );
      return;
    }

    const nextFieldErrors = validateGuestForm(guestValues);
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setCheckoutError(null);

    const snapshot: Cart = {
      ...cart,
      items: cart.items.map((item) => ({ ...item })),
    };

    const payload = {
      customer_name: guestValues.customer_name.trim(),
      customer_phone: guestValues.customer_phone.trim(),
      shipping_address: guestValues.shipping_address.trim(),
      source: "website",
    };

    try {
      const result = await checkoutCart(payload);
      void refreshCart();

      if (result.tracking_code) {
        try {
          window.sessionStorage.setItem(
            `araya_track_${result.tracking_code}`,
            JSON.stringify({
              tracking_code: result.tracking_code,
              invoice_number: result.invoice_number,
              order_number: result.order_number,
              invoice_status: result.invoice_status,
              order_status: result.order_status,
              created_at: result.created_at,
              customer_name: payload.customer_name,
              customer_phone: payload.customer_phone,
              shipping_address: payload.shipping_address,
              total_amount: result.total_amount ?? snapshot.total_amount,
              subtotal: snapshot.total_amount,
              snap_token: result.snap_token,
              redirect_url: result.redirect_url,
              items: snapshot.items.map((item) => ({
                id: String(item.id),
                product_name: item.product_name,
                qty: item.qty,
                unit_price: item.unit_price,
                subtotal: item.subtotal,
              })),
            }),
          );
        } catch {
          // Abaikan bila sessionStorage tidak tersedia.
        }

        router.push(`/track/${encodeURIComponent(result.tracking_code)}`);
        return;
      }

      setCheckoutResult(result);
      setSuccessSnapshot(snapshot);
    } catch (nextError) {
      setCheckoutError(getApiErrorMessage(nextError));

      const apiFields = getApiErrorFields(nextError);
      if (apiFields) {
        setFieldErrors((current) => ({
          ...current,
          customer_name: apiFields.customer_name,
          customer_phone: apiFields.customer_phone,
          shipping_address: apiFields.shipping_address,
        }));
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const isSuccess = successSnapshot !== null;
  const displayCart = successSnapshot ?? cart;

  return (
    <div className="min-h-screen bg-neutral-bg text-textmain print:min-h-0 print:bg-surface">
      <header className="fixed top-0 right-0 left-0 z-50 h-14 border-b border-borderline bg-surface print:hidden">
        <div className="mx-auto flex h-full w-full max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
                <span
                  className="material-symbols-outlined text-[20px]"
                  aria-hidden="true"
                >
                  account_balance
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-[15px] leading-tight font-bold tracking-tight text-textmain sm:text-[16px]">
                  Araya System
                </span>
                <span className="text-[11px] leading-none text-textmuted">
                  Universitas Pasundan
                </span>
              </div>
            </Link>

            <span
              className="hidden text-borderline sm:inline"
              aria-hidden="true"
            >
              |
            </span>

            <nav
              aria-label="Breadcrumb"
              className="hidden items-center gap-1.5 text-[13px] text-textmuted sm:flex"
            >
              <Link href="/" className="interactive hover:text-primary">
                Katalog
              </Link>
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                chevron_right
              </span>
              <span className="font-semibold text-primary" aria-current="page">
                Checkout
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/track"
              className="interactive press hidden items-center gap-1.5 rounded-[6px] border border-borderline bg-surface px-3 py-1.5 text-[12px] font-semibold text-textmain hover:bg-pillsubtle sm:inline-flex"
            >
              <span
                className="material-symbols-outlined text-[16px] text-primary"
                aria-hidden="true"
              >
                receipt_long
              </span>
              <span>Lacak Pesanan</span>
            </Link>
            <Link
              href="/"
              className="interactive press inline-flex items-center gap-1.5 rounded-[6px] border border-borderline bg-surface px-3 py-1.5 text-[12px] font-semibold text-textmain hover:bg-pillsubtle"
            >
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                arrow_back
              </span>
              <span>Kembali ke Katalog</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] px-4 pt-20 pb-12 sm:px-6 print:max-w-none print:px-0 print:pt-0 print:pb-0">
        <div className="mb-4 hidden border-b border-borderline pb-3 print:block">
          <p className="font-headline text-[16px] font-bold text-textmain">
            Araya System — Universitas Pasundan
          </p>
          <p className="text-[12px] text-textmuted">Ringkasan Pesanan</p>
        </div>

        {!isSuccess && isLoading && !cart ? (
          <section
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-[10px] border border-borderline bg-surface p-8 text-center"
          >
            <span
              className="material-symbols-outlined animate-spin text-[32px] text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <div>
              <h1 className="font-headline text-[18px] font-bold text-textmain">
                Memuat keranjang...
              </h1>
              <p className="mt-1 text-[13px] text-textmuted">
                Mohon tunggu sebentar, sedang mengambil rincian pesanan Anda.
              </p>
            </div>
          </section>
        ) : !isSuccess && error && !cart ? (
          <section
            role="alert"
            aria-live="assertive"
            className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-[10px] border border-borderline bg-surface p-8 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <span
                className="material-symbols-outlined text-[28px]"
                aria-hidden="true"
              >
                error
              </span>
            </div>
            <div>
              <h1 className="font-headline text-[18px] font-bold text-textmain">
                Keranjang belum bisa dimuat
              </h1>
              <p className="mt-1 max-w-[440px] text-[13px] leading-relaxed text-textmuted">
                {error}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void refreshCart()}
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] bg-primary px-4 text-[13px] font-bold text-white hover:bg-primary-hover"
              >
                Coba Lagi
              </button>
              <Link
                href="/"
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] border border-borderline bg-surface px-4 text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </section>
        ) : !displayCart || displayCart.items.length === 0 ? (
          <section
            role="status"
            aria-live="polite"
            className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-[10px] border border-borderline bg-surface p-8 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-badgeblue text-primary">
              <span
                className="material-symbols-outlined text-[28px]"
                aria-hidden="true"
              >
                shopping_cart
              </span>
            </div>
            <div>
              <h1 className="font-headline text-[20px] font-bold text-textmain">
                Keranjang masih kosong
              </h1>
              <p className="mt-1.5 max-w-[460px] text-[14px] leading-relaxed text-textmuted">
                Checkout tidak dapat diproses karena belum ada produk di
                keranjang. Tambahkan produk dari katalog terlebih dahulu.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className="interactive press inline-flex h-10 items-center justify-center gap-2 rounded-[6px] bg-primary px-5 text-[14px] font-bold text-white hover:bg-primary-hover"
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden="true"
                >
                  storefront
                </span>
                <span>Kembali ke Katalog</span>
              </Link>
              <Link
                href="/track"
                className="interactive press inline-flex h-10 items-center justify-center gap-2 rounded-[6px] border border-borderline bg-surface px-4 text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  aria-hidden="true"
                >
                  receipt_long
                </span>
                <span>Lacak Pesanan</span>
              </Link>
            </div>
          </section>
        ) : (
          <form onSubmit={handleCheckout} noValidate>
            <section
              aria-live="polite"
              className="mb-5 rounded-[10px] border border-borderline bg-surface p-5 sm:p-6"
            >
              {isSuccess ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                      <span
                        className="material-symbols-outlined text-[26px]"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                    </div>
                    <div>
                      <h1 className="font-headline text-[20px] leading-snug font-bold text-textmain sm:text-[22px]">
                        Pesanan Berhasil Dibuat
                      </h1>
                      <p className="mt-1 text-[14px] leading-relaxed text-textmuted">
                        Pesanan berhasil dibuat dan diteruskan ke unit usaha.
                        Keranjang sudah dikosongkan.
                      </p>
                      {checkoutResult?.invoice_number ||
                      checkoutResult?.order_number ? (
                        <p className="mt-1.5 text-[13px] font-medium text-textmain">
                          {checkoutResult.invoice_number
                            ? `Invoice: ${checkoutResult.invoice_number}`
                            : null}
                          {checkoutResult.invoice_number &&
                          checkoutResult.order_number
                            ? " • "
                            : null}
                          {checkoutResult.order_number
                            ? `No. Order: ${checkoutResult.order_number}`
                            : null}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[12px] font-bold text-emerald-800">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-600"
                      aria-hidden="true"
                    />
                    Pesanan Terkirim
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="font-headline text-[20px] leading-snug font-bold text-textmain sm:text-[22px]">
                      Checkout Pesanan
                    </h1>
                    <p className="mt-1 text-[14px] text-textmuted">
                      Lengkapi data pemesan dan periksa rincian produk sebelum
                      membuat pesanan serta melanjutkan ke pembayaran.
                    </p>
                  </div>

                  <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-badgeblue px-3.5 py-1.5 text-[12px] font-bold text-primary">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    {displayCart.total_items} Item di Keranjang
                  </span>
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 print:block print:space-y-4">
              <div className="flex flex-col gap-5 lg:col-span-8">
                <section className="rounded-[10px] border border-borderline bg-surface p-5">
                  <h2 className="mb-4 font-headline text-[16px] font-bold text-textmain">
                    Informasi Pemesan
                  </h2>

                  {isSuccess ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-[12px] font-medium text-textmuted">
                          Nama Pemesan
                        </p>
                        <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                          {guestValues.customer_name}
                        </p>
                      </div>
                      <div>
                        <p className="text-[12px] font-medium text-textmuted">
                          No. Telepon / WhatsApp
                        </p>
                        <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                          {guestValues.customer_phone}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-[12px] font-medium text-textmuted">
                          Alamat Pengiriman / Catatan Pengambilan
                        </p>
                        <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                          {guestValues.shipping_address}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`${formId}-name`}
                          className="mb-1 block text-[12px] font-bold text-textmain"
                        >
                          Nama Lengkap{" "}
                          <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id={`${formId}-name`}
                          name="customer_name"
                          type="text"
                          autoComplete="name"
                          placeholder="Contoh: Andi Wijaya"
                          value={guestValues.customer_name}
                          onChange={handleGuestChange}
                          disabled={isSubmitting}
                          className={`h-9 w-full rounded-[6px] bg-white px-3 text-[13px] text-textmain transition-all focus:outline-none disabled:bg-pillsubtle disabled:opacity-70 ${
                            fieldErrors.customer_name
                              ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                              : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                          }`}
                        />
                        {fieldErrors.customer_name ? (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors.customer_name}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label
                          htmlFor={`${formId}-phone`}
                          className="mb-1 block text-[12px] font-bold text-textmain"
                        >
                          No. Telepon / WhatsApp{" "}
                          <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id={`${formId}-phone`}
                          name="customer_phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="08xxxxxxxxxx / +628xxxxxxxxxx"
                          value={guestValues.customer_phone}
                          onChange={handleGuestChange}
                          disabled={isSubmitting}
                          className={`h-9 w-full rounded-[6px] bg-white px-3 text-[13px] text-textmain transition-all focus:outline-none disabled:bg-pillsubtle disabled:opacity-70 ${
                            fieldErrors.customer_phone
                              ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                              : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                          }`}
                        />
                        {fieldErrors.customer_phone ? (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors.customer_phone}
                          </p>
                        ) : null}
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`${formId}-address`}
                          className="mb-1 block text-[12px] font-bold text-textmain"
                        >
                          Alamat Pengiriman / Catatan Pengambilan{" "}
                          <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          id={`${formId}-address`}
                          name="shipping_address"
                          rows={2}
                          autoComplete="street-address"
                          placeholder="Contoh: Jl. Setiabudhi No. 193, Bandung atau Ambil langsung di kampus"
                          value={guestValues.shipping_address}
                          onChange={handleGuestChange}
                          disabled={isSubmitting}
                          className={`w-full resize-none rounded-[6px] bg-white p-3 text-[13px] text-textmain transition-all focus:outline-none disabled:bg-pillsubtle disabled:opacity-70 ${
                            fieldErrors.shipping_address
                              ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                              : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                          }`}
                        />
                        {fieldErrors.shipping_address ? (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors.shipping_address}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )}
                </section>

                <section className="rounded-[10px] border border-borderline bg-surface p-5">
                  <h2 className="mb-4 font-headline text-[16px] font-bold text-textmain">
                    Rincian Item Pesanan
                  </h2>

                  <div className="divide-y divide-borderline/70">
                    {displayCart.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-borderline/60 bg-pillsubtle text-border-subtle print:hidden">
                            <span
                              className="material-symbols-outlined text-[24px]"
                              aria-hidden="true"
                            >
                              image
                            </span>
                          </div>
                          <div className="min-w-0">
                            <h3 className="break-words font-headline text-[14px] leading-snug font-bold text-textmain">
                              {item.product_name}
                            </h3>
                            <p className="mt-0.5 text-[12px] text-textmuted">
                              {item.qty} x {formatRupiah(item.unit_price)}
                            </p>
                          </div>
                        </div>

                        <p className="shrink-0 text-right text-[14px] font-bold text-textmain">
                          {formatRupiah(item.subtotal)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <aside className="rounded-[10px] border border-borderline bg-surface p-5 lg:col-span-4">
                <h2 className="mb-4 font-headline text-[16px] font-bold text-textmain">
                  Ringkasan Pesanan
                </h2>

                {!isSuccess ? (
                  <div className="mb-4 rounded-[8px] border border-primary/20 bg-badgeblue/60 p-3">
                    <div className="flex items-center gap-2 text-[12px] font-bold text-primary">
                      <span
                        className="material-symbols-outlined text-[18px]"
                        aria-hidden="true"
                      >
                        payments
                      </span>
                      <span>Pembayaran via Midtrans Snap</span>
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-textmuted">
                      Setelah pesanan dibuat, Anda akan mendapatkan kode lacak 8
                      digit untuk membayar via Midtrans Sandbox dan memantau
                      status pesanan.
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-col gap-2.5 text-[14px]">
                  <div className="flex items-center justify-between gap-4 text-textmuted">
                    <span>Subtotal Produk ({displayCart.total_items} Item)</span>
                    <span className="font-semibold text-textmain">
                      {formatRupiah(displayCart.total_amount)}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-4 border-t border-dashed border-borderline pt-3">
                    <span className="font-headline text-[14px] font-bold text-textmain">
                      Total Pesanan
                    </span>
                    <span className="font-headline text-[20px] font-bold text-primary">
                      {formatRupiah(
                        checkoutResult?.total_amount ?? displayCart.total_amount,
                      )}
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-[12px] leading-normal text-textmuted">
                  Harga belum termasuk PPN dan biaya pengiriman jika ada.
                </p>

                {checkoutError && !isSuccess ? (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-rose-200 bg-rose-50 px-3.5 py-3 text-[13px] text-rose-800 print:hidden"
                  >
                    <span
                      className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-rose-600"
                      aria-hidden="true"
                    >
                      error
                    </span>
                    <p className="leading-snug">{checkoutError}</p>
                  </div>
                ) : null}

                {isSuccess ? (
                  <div className="mt-4 flex flex-col gap-2.5 print:hidden">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="interactive press flex h-10 w-full items-center justify-center gap-2 rounded-[6px] border border-border-subtle bg-surface text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
                    >
                      <span
                        className="material-symbols-outlined text-[18px]"
                        aria-hidden="true"
                      >
                        print
                      </span>
                      <span>Cetak Ringkasan</span>
                    </button>

                    <Link
                      href="/"
                      className="interactive press flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-primary text-[14px] font-bold text-white shadow-sm hover:bg-primary-hover"
                    >
                      <span
                        className="material-symbols-outlined text-[18px]"
                        aria-hidden="true"
                      >
                        storefront
                      </span>
                      <span>Kembali ke Katalog</span>
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col gap-2.5 print:hidden">
                    <button
                      type="submit"
                      disabled={isSubmitting || displayCart.items.length === 0}
                      aria-busy={isSubmitting}
                      className="interactive press flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-primary text-[14px] font-bold text-white shadow-sm hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          isSubmitting ? "animate-spin" : ""
                        }`}
                        aria-hidden="true"
                      >
                        {isSubmitting ? "progress_activity" : "shopping_bag"}
                      </span>
                      <span>
                        {isSubmitting
                          ? "Memproses Pesanan..."
                          : "Buat Pesanan & Lanjut Bayar"}
                      </span>
                    </button>

                    <Link
                      href="/"
                      className="interactive press flex h-10 w-full items-center justify-center rounded-[6px] border border-borderline bg-surface text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
                    >
                      Kembali ke Katalog
                    </Link>
                  </div>
                )}
              </aside>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
