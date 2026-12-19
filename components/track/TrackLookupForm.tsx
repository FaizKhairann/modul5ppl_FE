"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

export default function TrackLookupForm() {
  const router = useRouter();
  const inputId = useId();
  const [kode, setKode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = kode.replace(/\s+/g, "");

    if (!cleaned) {
      setError("Masukkan kode lacak 8 digit pesanan Anda.");
      return;
    }

    if (!/^\d{8}$/.test(cleaned)) {
      setError("Kode lacak harus terdiri dari 8 digit angka.");
      return;
    }

    router.push(`/track/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="min-h-screen bg-neutral-bg text-textmain">
      <header className="fixed top-0 right-0 left-0 z-50 h-14 border-b border-borderline bg-surface">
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
                Lacak Pesanan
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
            <span>Kembali ke Katalog</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[540px] flex-col px-4 pt-24 pb-12 sm:px-6">
        <section className="rounded-[10px] border border-borderline bg-surface p-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-badgeblue text-primary">
            <span
              className="material-symbols-outlined text-[24px]"
              aria-hidden="true"
            >
              receipt_long
            </span>
          </div>

          <h1 className="font-headline text-[22px] leading-snug font-bold text-textmain">
            Lacak Status Tagihan & Pesanan
          </h1>
          <p className="mt-1.5 text-[14px] leading-relaxed text-textmuted">
            Masukkan kode lacak 8 digit yang diperoleh setelah checkout untuk
            melihat status invoice, melanjutkan pembayaran Midtrans, atau
            memantau progres pesanan.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
            <div>
              <label
                htmlFor={inputId}
                className="mb-1.5 block text-[12px] font-bold text-textmain"
              >
                Kode Lacak (8 Digit Angka)
              </label>
              <input
                id={inputId}
                type="text"
                inputMode="numeric"
                maxLength={8}
                placeholder="Contoh: 12345678"
                value={kode}
                onChange={(event) => {
                  const digitsOnly = event.target.value.replace(/\D/g, "");
                  setKode(digitsOnly);
                  setError(null);
                }}
                className={`h-11 w-full rounded-[6px] bg-white px-3.5 font-mono text-[15px] tracking-widest text-textmain transition-all focus:outline-none ${
                  error
                    ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                    : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                }`}
              />
              {error ? (
                <p role="alert" className="mt-1.5 text-[12px] text-rose-600">
                  {error}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="interactive press flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-primary text-[14px] font-bold text-white shadow-sm hover:bg-primary-hover"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                search
              </span>
              <span>Lacak Pesanan</span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
