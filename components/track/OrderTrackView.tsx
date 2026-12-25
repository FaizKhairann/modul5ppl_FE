"use client";

import axios from "axios";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  createTrackingPayment,
  getOrderTracking,
  isSafeHttpUrl,
} from "@/lib/api/track";
import { formatRupiah } from "@/lib/format";
import type { ApiError, OrderTracking, PaymentSession } from "@/lib/types/api";

interface OrderTrackViewProps {
  kode: string;
}

type InvoiceStage = "paid" | "unpaid" | "failed";
type OrderStage = "waiting" | "new" | "processing" | "completed" | "cancelled";

function resolveInvoiceStage(status?: string): InvoiceStage {
  const normalized = (status ?? "").trim().toLowerCase();
  if (
    ["lunas", "paid", "settlement", "capture", "success", "terbayar"].includes(
      normalized,
    )
  ) {
    return "paid";
  }
  if (
    ["expired", "kedaluwarsa", "failed", "gagal", "cancelled", "dibatalkan", "deny"].includes(
      normalized,
    )
  ) {
    return "failed";
  }
  return "unpaid";
}

function resolveOrderStage(
  orderStatus: string | undefined,
  invoiceStage: InvoiceStage,
): OrderStage {
  const normalized = (orderStatus ?? "").trim().toLowerCase();

  if (["selesai", "completed", "done", "finished"].includes(normalized)) {
    return "completed";
  }
  if (
    ["diproses", "processing", "in_progress", "on_process"].includes(normalized)
  ) {
    return "processing";
  }
  if (["dibatalkan", "cancelled", "canceled", "rejected"].includes(normalized)) {
    return "cancelled";
  }
  if (["baru", "new", "confirmed", "paid"].includes(normalized)) {
    return invoiceStage === "paid" ? "new" : "waiting";
  }

  return invoiceStage === "paid" ? "new" : "waiting";
}

function formatDateTime(value?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function readCachedSnapshot(kode: string): OrderTracking | null {
  try {
    const raw = window.sessionStorage.getItem(`araya_track_${kode}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OrderTracking;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function isTrackingNotFoundError(error: unknown): boolean {
  if (!axios.isAxiosError<ApiError>(error)) return false;
  return (
    error.response?.status === 404 ||
    error.response?.data?.error?.code === "TRACKING_CODE_NOT_FOUND"
  );
}

function mergeWithCachedSnapshot(
  liveData: OrderTracking,
  kode: string,
): OrderTracking {
  const cached = readCachedSnapshot(kode);
  return {
    ...liveData,
    customer_name: liveData.customer_name ?? cached?.customer_name,
    customer_phone: liveData.customer_phone ?? cached?.customer_phone,
    shipping_address: liveData.shipping_address ?? cached?.shipping_address,
    items: liveData.items.length > 0 ? liveData.items : (cached?.items ?? []),
    subtotal: liveData.subtotal ?? cached?.subtotal,
    total_amount: liveData.total_amount ?? cached?.total_amount,
  };
}

export default function OrderTrackView({ kode }: OrderTrackViewProps) {
  const [tracking, setTracking] = useState<OrderTracking | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [isCreatingPayment, setIsCreatingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSession, setPaymentSession] = useState<PaymentSession | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const paymentLockRef = useRef(false);

  async function refreshTracking(showInitialSpinner = false) {
    if (showInitialSpinner) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setLoadError(null);
    setIsNotFound(false);

    try {
      const liveData = await getOrderTracking(kode);
      const merged = mergeWithCachedSnapshot(liveData, kode);
      setTracking(merged);
      if (merged.redirect_url || merged.snap_token) {
        setPaymentSession({
          snap_token: merged.snap_token,
          redirect_url: merged.redirect_url,
        });
      }
    } catch (nextError) {
      const notFound = isTrackingNotFoundError(nextError);
      setIsNotFound(notFound);
      if (notFound) {
        setTracking(null);
      }
      setLoadError(getApiErrorMessage(nextError));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    let isActive = true;

    async function loadInitialTracking() {
      try {
        const liveData = await getOrderTracking(kode);
        if (!isActive) return;

        const merged = mergeWithCachedSnapshot(liveData, kode);
        setTracking(merged);
        setLoadError(null);
        setIsNotFound(false);
        if (merged.redirect_url || merged.snap_token) {
          setPaymentSession({
            snap_token: merged.snap_token,
            redirect_url: merged.redirect_url,
          });
        }
      } catch (nextError) {
        if (!isActive) return;

        const notFound = isTrackingNotFoundError(nextError);
        setIsNotFound(notFound);
        if (!notFound) {
          const cached = readCachedSnapshot(kode);
          if (cached) {
            setTracking(cached);
          }
        }
        setLoadError(getApiErrorMessage(nextError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialTracking();

    return () => {
      isActive = false;
    };
  }, [kode]);

  async function handlePayNow() {
    if (paymentLockRef.current) {
      return;
    }

    if (isSafeHttpUrl(paymentSession?.redirect_url)) {
      const opened = window.open(
        paymentSession.redirect_url,
        "_blank",
        "noopener,noreferrer",
      );
      if (!opened) {
        window.location.assign(paymentSession.redirect_url);
      }
      return;
    }

    paymentLockRef.current = true;
    setIsCreatingPayment(true);
    setPaymentError(null);

    try {
      const session = await createTrackingPayment(kode);
      setPaymentSession(session);

      if (isSafeHttpUrl(session.redirect_url)) {
        const opened = window.open(
          session.redirect_url,
          "_blank",
          "noopener,noreferrer",
        );
        if (!opened) {
          window.location.assign(session.redirect_url);
        }
      } else if (!session.snap_token) {
        setPaymentError(
          "Tautan pembayaran belum tersedia dari server. Coba lagi beberapa saat.",
        );
      }
    } catch (nextError) {
      setPaymentError(getApiErrorMessage(nextError));
    } finally {
      paymentLockRef.current = false;
      setIsCreatingPayment(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard?.writeText(tracking?.tracking_code ?? kode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard tidak tersedia pada context non-HTTPS.
    }
  }

  const invoiceStage = resolveInvoiceStage(tracking?.invoice_status);
  const orderStage = resolveOrderStage(tracking?.order_status, invoiceStage);
  const isCompleted = orderStage === "completed";
  const isCancelled = orderStage === "cancelled";

  const stepActiveCount =
    orderStage === "completed"
      ? 3
      : orderStage === "processing"
        ? 2
        : orderStage === "new"
          ? 1
          : 0;

  const invoiceBadgeLabel =
    invoiceStage === "paid"
      ? "Invoice: Lunas"
      : invoiceStage === "failed"
        ? "Invoice: Kedaluwarsa / Gagal"
        : "Invoice: Belum Lunas";

  const orderBadgeLabel =
    orderStage === "completed"
      ? "Order: Selesai"
      : orderStage === "processing"
        ? "Order: Diproses"
        : orderStage === "new"
          ? "Order: Baru"
          : orderStage === "cancelled"
            ? "Order: Dibatalkan"
            : "Order: Menunggu Pembayaran";

  const stepperCaption =
    orderStage === "completed"
      ? tracking?.partner_name
        ? `Pesanan telah selesai dan siap diambil di ${tracking.partner_name}.`
        : "Pesanan telah selesai diproses."
      : orderStage === "processing"
        ? "Pesanan sedang diproses oleh unit usaha / mitra."
        : orderStage === "new"
          ? "Pembayaran telah diterima. Pesanan masuk antrean unit usaha."
          : orderStage === "cancelled"
            ? "Pesanan ini telah dibatalkan."
            : "Status order akan otomatis aktif menjadi 'Baru' setelah pembayaran invoice lunas.";

  const totalQty =
    tracking?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0;
  const computedSubtotal =
    tracking?.subtotal ??
    tracking?.items.reduce((sum, item) => sum + item.subtotal, 0) ??
    tracking?.total_amount ??
    0;
  const totalAmount = tracking?.total_amount ?? computedSubtotal;
  const createdAtText = formatDateTime(tracking?.created_at);
  const paidAtText = formatDateTime(tracking?.paid_at);

  const hasCustomerInfo = Boolean(
    tracking?.customer_name ||
      tracking?.customer_phone ||
      tracking?.customer_email ||
      tracking?.shipping_address ||
      tracking?.partner_name,
  );

  const steps = [
    { key: "new", label: "Baru" },
    { key: "processing", label: "Diproses" },
    { key: "completed", label: "Selesai" },
  ];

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
              <Link href="/track" className="interactive hover:text-primary">
                Lacak Pesanan
              </Link>
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                chevron_right
              </span>
              <span className="font-semibold text-primary" aria-current="page">
                Detail Pesanan
              </span>
            </nav>
          </div>

          <Link
            href="/"
            className="interactive press inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border border-borderline bg-surface px-3 py-1.5 text-[12px] font-semibold text-textmain hover:bg-pillsubtle"
          >
            <span
              className="material-symbols-outlined text-[16px]"
              aria-hidden="true"
            >
              arrow_back
            </span>
            <span>Katalog</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] px-4 pt-20 pb-12 sm:px-6 print:max-w-none print:px-0 print:pt-0 print:pb-0">
        <div className="mb-4 hidden border-b border-borderline pb-3 print:block">
          <p className="font-headline text-[16px] font-bold text-textmain">
            Araya System — Universitas Pasundan
          </p>
          <p className="text-[12px] text-textmuted">
            Detail Invoice & Status Pesanan
          </p>
        </div>

        {isLoading && !tracking ? (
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
                Memuat detail pesanan...
              </h1>
              <p className="mt-1 text-[13px] text-textmuted">
                Mengambil status invoice dan pesanan untuk kode lacak{" "}
                <span className="font-mono font-semibold text-textmain">
                  {kode}
                </span>
                .
              </p>
            </div>
          </section>
        ) : !tracking && isNotFound ? (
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
                search_off
              </span>
            </div>
            <div>
              <h1 className="font-headline text-[18px] font-bold text-textmain">
                Kode lacak tidak ditemukan
              </h1>
              <p className="mt-1 max-w-[460px] text-[13px] leading-relaxed text-textmuted">
                {loadError ?? `Pesanan dengan kode lacak ${kode} tidak ditemukan.`}{" "}
                Periksa kembali 8 digit kode lacak pesanan Anda.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/track"
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] bg-primary px-4 text-[13px] font-bold text-white hover:bg-primary-hover"
              >
                Masukkan Kode Lain
              </Link>
              <Link
                href="/"
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] border border-borderline bg-surface px-4 text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </section>
        ) : !tracking ? (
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
                Pesanan belum bisa dimuat
              </h1>
              <p className="mt-1 max-w-[460px] text-[13px] leading-relaxed text-textmuted">
                {loadError ??
                  `Data pesanan untuk kode lacak ${kode} tidak ditemukan.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void refreshTracking(true)}
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] bg-primary px-4 text-[13px] font-bold text-white hover:bg-primary-hover"
              >
                Coba Lagi
              </button>
              <Link
                href="/track"
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] border border-borderline bg-surface px-4 text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
              >
                Masukkan Kode Lain
              </Link>
              <Link
                href="/"
                className="interactive press inline-flex h-10 items-center justify-center rounded-[6px] border border-borderline bg-surface px-4 text-[13px] font-semibold text-textmain hover:bg-pillsubtle"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </section>
        ) : (
          <>
            {loadError ? (
              <div
                role="alert"
                className="mb-4 flex items-center justify-between gap-3 rounded-[8px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900 print:hidden"
              >
                <span>
                  Status terbaru belum bisa disinkronkan dari server ({loadError}
                  ). Menampilkan data terakhir yang tersimpan.
                </span>
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={() => void refreshTracking(false)}
                  className="shrink-0 font-bold underline hover:opacity-80 disabled:opacity-50"
                >
                  Coba Lagi
                </button>
              </div>
            ) : null}

            <section className="mb-5 rounded-[10px] border border-borderline bg-surface p-5 sm:p-6">
              <div className="mb-5 flex flex-col justify-between gap-4 border-b border-borderline pb-4 md:flex-row md:items-center">
                <div>
                  <h1 className="font-headline text-[20px] leading-snug font-bold tracking-tight text-textmain">
                    {tracking.invoice_number ??
                      `Pesanan #${tracking.tracking_code}`}
                  </h1>
                  <p className="mt-1 text-[13px] text-textmuted">
                    {tracking.order_number ? (
                      <>
                        No. Order:{" "}
                        <span className="font-semibold text-textmain">
                          {tracking.order_number}
                        </span>
                        {" • "}
                      </>
                    ) : null}
                    Kode Lacak:{" "}
                    <span className="font-mono font-semibold text-textmain">
                      {tracking.tracking_code}
                    </span>
                    {createdAtText ? ` • Dibuat ${createdAtText}` : null}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-bold ${
                      invoiceStage === "paid"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        invoiceStage === "paid"
                          ? "bg-emerald-700"
                          : "bg-rose-600"
                      }`}
                      aria-hidden="true"
                    />
                    {invoiceBadgeLabel}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-bold ${
                      orderStage === "completed"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : orderStage === "new" || orderStage === "processing"
                          ? "border-primary/20 bg-badgeblue text-primary"
                          : orderStage === "cancelled"
                            ? "border-rose-200 bg-rose-50 text-rose-800"
                            : "border-borderline bg-pillsubtle text-textmuted"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        orderStage === "completed"
                          ? "bg-emerald-700"
                          : orderStage === "new" || orderStage === "processing"
                            ? "bg-primary"
                            : orderStage === "cancelled"
                              ? "bg-rose-600"
                              : "bg-border-subtle"
                      }`}
                      aria-hidden="true"
                    />
                    {orderBadgeLabel}
                  </span>
                </div>
              </div>

              {isCancelled ? (
                <p className="text-center text-[13px] font-medium text-rose-700">
                  {stepperCaption}
                </p>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="flex w-full max-w-xl items-center justify-between">
                    {steps.map((step, index) => {
                      const stepNumber = index + 1;
                      const isStepActive = stepActiveCount >= stepNumber;
                      const isConnectorActive = stepActiveCount > stepNumber;
                      const activeBg = isCompleted
                        ? "bg-emerald-700 text-white"
                        : "bg-primary text-white";
                      const activeText = isCompleted
                        ? "font-bold text-emerald-800"
                        : "font-bold text-primary";
                      const activeLine = isCompleted
                        ? "bg-emerald-700"
                        : "bg-primary";

                      return (
                        <div
                          key={step.key}
                          className="contents"
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <div
                              className={`flex h-8 w-8 items-center justify-center rounded-full ${
                                isStepActive
                                  ? activeBg
                                  : "border border-borderline bg-pillsubtle text-border-subtle"
                              }`}
                            >
                              <span
                                className="material-symbols-outlined text-[16px]"
                                aria-hidden="true"
                              >
                                {isStepActive
                                  ? "check"
                                  : "radio_button_unchecked"}
                              </span>
                            </div>
                            <span
                              className={`text-[12px] ${
                                isStepActive ? activeText : "text-textmuted"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>

                          {index < steps.length - 1 ? (
                            <div
                              className={`mx-3 -mt-5 h-px flex-1 ${
                                isConnectorActive
                                  ? activeLine
                                  : "bg-borderline"
                              }`}
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-4 text-center text-[12px] italic text-textmuted">
                    {stepperCaption}
                  </p>
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 print:block print:space-y-4">
              <div className="flex flex-col gap-5 lg:col-span-8">
                {hasCustomerInfo ? (
                  <section className="rounded-[10px] border border-borderline bg-surface p-5">
                    <h2 className="mb-4 font-headline text-[16px] font-bold text-textmain">
                      Informasi Pemesan
                    </h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {tracking.customer_name ? (
                        <div>
                          <p className="text-[12px] font-medium text-textmuted">
                            Nama Pemesan
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                            {tracking.customer_name}
                          </p>
                        </div>
                      ) : null}
                      {tracking.customer_email ? (
                        <div>
                          <p className="text-[12px] font-medium text-textmuted">
                            Email
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                            {tracking.customer_email}
                          </p>
                        </div>
                      ) : null}
                      {tracking.customer_phone ? (
                        <div>
                          <p className="text-[12px] font-medium text-textmuted">
                            No. WhatsApp
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                            {tracking.customer_phone}
                          </p>
                        </div>
                      ) : null}
                      {tracking.partner_name ? (
                        <div>
                          <p className="text-[12px] font-medium text-textmuted">
                            Toko / Mitra
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-primary">
                            {tracking.partner_name}
                          </p>
                        </div>
                      ) : null}
                      {tracking.shipping_address ? (
                        <div className="sm:col-span-2">
                          <p className="text-[12px] font-medium text-textmuted">
                            Alamat Pengiriman
                          </p>
                          <p className="mt-0.5 text-[14px] font-semibold text-textmain">
                            {tracking.shipping_address}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </section>
                ) : null}

                <section className="rounded-[10px] border border-borderline bg-surface p-5">
                  <h2 className="mb-4 font-headline text-[16px] font-bold text-textmain">
                    Rincian Item Pesanan
                  </h2>

                  {tracking.items.length === 0 ? (
                    <p className="text-[13px] text-textmuted">
                      Rincian item tidak disertakan dalam data pelacakan.
                    </p>
                  ) : (
                    <div className="divide-y divide-borderline/70">
                      {tracking.items.map((item) => (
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
                                {item.qty}
                                {item.unit ? ` ${item.unit}` : ""} x{" "}
                                {formatRupiah(item.unit_price)}
                              </p>
                            </div>
                          </div>
                          <p className="shrink-0 text-right text-[14px] font-bold text-textmain">
                            {formatRupiah(item.subtotal)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <aside className="rounded-[10px] border border-borderline bg-surface p-5 lg:col-span-4">
                <h2 className="mb-3 font-headline text-[16px] font-bold text-textmain">
                  Ringkasan Pembayaran
                </h2>

                <div className="mb-4 rounded-[8px] border border-primary/25 bg-badgeblue/60 p-3">
                  <div className="mb-2 text-[12px] font-bold text-primary">
                    Kode Lacak 8 Digit
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded border border-borderline bg-surface px-3 py-2">
                    <span className="font-mono text-[15px] font-bold tracking-wider text-textmain">
                      {tracking.tracking_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      aria-label="Salin kode lacak"
                      title="Salin kode lacak"
                      className="interactive press rounded p-1 text-primary hover:bg-pillsubtle print:hidden"
                    >
                      <span
                        className="material-symbols-outlined text-[18px]"
                        aria-hidden="true"
                      >
                        content_copy
                      </span>
                    </button>
                  </div>
                  {copied ? (
                    <p
                      role="status"
                      className="mt-1.5 text-[11px] font-semibold text-primary"
                    >
                      Kode lacak berhasil disalin.
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-textmuted">
                      Simpan kode ini untuk melacak pesanan tanpa login.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 border-t border-borderline pt-3.5 text-[14px]">
                  <div className="flex items-center justify-between gap-4 text-textmuted">
                    <span>
                      Subtotal Produk
                      {totalQty > 0 ? ` (${totalQty} Item)` : ""}
                    </span>
                    <span className="font-semibold text-textmain">
                      {formatRupiah(computedSubtotal)}
                    </span>
                  </div>

                  {typeof tracking.tax_amount === "number" ? (
                    <div className="flex items-center justify-between gap-4 text-textmuted">
                      <span>PPN</span>
                      <span className="font-semibold text-textmain">
                        {formatRupiah(tracking.tax_amount)}
                      </span>
                    </div>
                  ) : null}

                  {typeof tracking.service_fee === "number" ? (
                    <div className="flex items-center justify-between gap-4 text-textmuted">
                      <span>Biaya Layanan</span>
                      <span className="font-semibold text-textmain">
                        {formatRupiah(tracking.service_fee)}
                      </span>
                    </div>
                  ) : null}

                  <div className="mt-1 flex items-center justify-between gap-4 border-t border-dashed border-borderline pt-2.5">
                    <span className="font-headline text-[14px] font-bold text-textmain">
                      Total Tagihan
                    </span>
                    <span className="font-headline text-[20px] font-bold text-primary">
                      {formatRupiah(totalAmount)}
                    </span>
                  </div>
                </div>

                {paymentError ? (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12px] text-rose-800 print:hidden"
                  >
                    <span
                      className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-rose-600"
                      aria-hidden="true"
                    >
                      error
                    </span>
                    <p className="leading-snug">{paymentError}</p>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-col gap-2.5 print:hidden">
                  {invoiceStage === "paid" ? (
                    <div className="flex min-h-11 w-full items-center justify-center rounded-[6px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-[13px] font-bold text-emerald-800">
                      Pembayaran Terverifikasi
                      {paidAtText ? ` • ${paidAtText}` : ""}
                    </div>
                  ) : !isCancelled && invoiceStage === "unpaid" ? (
                    <button
                      type="button"
                      disabled={isCreatingPayment}
                      aria-busy={isCreatingPayment}
                      onClick={() => void handlePayNow()}
                      className="interactive press flex h-11 w-full items-center justify-center rounded-[6px] bg-primary text-[14px] font-bold text-white shadow-sm hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isCreatingPayment
                        ? "Memproses Pembayaran..."
                        : "Bayar Sekarang"}
                    </button>
                  ) : null}

                  {!isCompleted && !isCancelled ? (
                    <button
                      type="button"
                      disabled={isRefreshing}
                      aria-busy={isRefreshing}
                      onClick={() => void refreshTracking(false)}
                      className="interactive press flex h-10 w-full items-center justify-center gap-2 rounded-[6px] border border-borderline bg-surface text-[13px] font-semibold text-textmain hover:bg-pillsubtle disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          isRefreshing ? "animate-spin" : ""
                        }`}
                        aria-hidden="true"
                      >
                        refresh
                      </span>
                      <span>
                        {isRefreshing
                          ? "Memperbarui Status..."
                          : "Cek Status Pembayaran"}
                      </span>
                    </button>
                  ) : null}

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
                    <span>Cetak Invoice</span>
                  </button>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
