"use client";

import { useEffect, useId, useRef, useState } from "react";
import { getReportCategories, reportPartner } from "@/lib/api/catalog";
import { getApiErrorFields, getApiErrorMessage } from "@/lib/api/client";
import type {
  CreatePartnerReport,
  Partner,
  ReportCategory,
  ReportCategoryValue,
} from "@/lib/types/api";

interface ReportPartnerModalProps {
  partners: Partner[];
  initialCategories: ReportCategory[];
  defaultPartnerId?: number;
}

interface FormValues {
  partner_id: string;
  kategori: string;
  keterangan: string;
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

const MAX_NOTE_LENGTH = 500;

export default function ReportPartnerModal({
  partners,
  initialCategories,
  defaultPartnerId,
}: ReportPartnerModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [categories, setCategories] =
    useState<ReportCategory[]>(initialCategories);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [values, setValues] = useState<FormValues>({
    partner_id: defaultPartnerId ? String(defaultPartnerId) : "",
    kategori: "",
    keterangan: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [isToastLeaving, setIsToastLeaving] = useState(false);
  const submittingRef = useRef(false);
  const formId = useId();
  const dialogTitleId = `${formId}-title`;

  const isNoteRequired = values.kategori === "lainnya";

  function openModal() {
    setValues({
      partner_id: defaultPartnerId ? String(defaultPartnerId) : "",
      kategori: "",
      keterangan: "",
    });
    setErrors({});
    setGeneralError(null);
    setCategoriesError(null);
    setIsOpen(true);

    if (categories.length === 0) {
      void loadCategories();
    }
  }

  function closeModal() {
    if (submittingRef.current) {
      return;
    }

    setIsOpen(false);
    setErrors({});
    setGeneralError(null);
  }

  async function loadCategories() {
    setIsLoadingCategories(true);
    setCategoriesError(null);

    try {
      const nextCategories = await getReportCategories();
      setCategories(nextCategories);
    } catch (nextError) {
      setCategoriesError(getApiErrorMessage(nextError));
    } finally {
      setIsLoadingCategories(false);
    }
  }

  function validateForm(currentValues: FormValues): FieldErrors {
    const nextErrors: FieldErrors = {};
    const parsedPartnerId = Number(currentValues.partner_id);

    if (
      !currentValues.partner_id ||
      !Number.isInteger(parsedPartnerId) ||
      parsedPartnerId <= 0
    ) {
      nextErrors.partner_id = "Mitra yang dilaporkan wajib dipilih.";
    }

    if (!currentValues.kategori) {
      nextErrors.kategori = "Kategori laporan wajib dipilih.";
    }

    const trimmedNote = currentValues.keterangan.trim();
    if (currentValues.kategori === "lainnya" && !trimmedNote) {
      nextErrors.keterangan =
        "Keterangan wajib diisi jika memilih kategori Lainnya.";
    } else if (trimmedNote.length > MAX_NOTE_LENGTH) {
      nextErrors.keterangan = `Keterangan maksimal ${MAX_NOTE_LENGTH} karakter.`;
    }

    return nextErrors;
  }

  function handleChange(
    event: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;

    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({
      ...current,
      [name]: undefined,
      ...(name === "kategori" ? { keterangan: undefined } : {}),
    }));
    setGeneralError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    const nextErrors = validateForm(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setGeneralError(null);

    const trimmedNote = values.keterangan.trim();
    const payload: CreatePartnerReport = {
      kategori: values.kategori as ReportCategoryValue,
      keterangan: trimmedNote ? trimmedNote : null,
    };

    try {
      await reportPartner(Number(values.partner_id), payload);
      setIsOpen(false);
      setValues({
        partner_id: defaultPartnerId ? String(defaultPartnerId) : "",
        kategori: "",
        keterangan: "",
      });
      setErrors({});
      setIsToastLeaving(false);
      setSubmitMessage("Laporan berhasil dikirim dan akan ditinjau pengelola.");
    } catch (nextError) {
      setGeneralError(getApiErrorMessage(nextError));

      const apiFields = getApiErrorFields(nextError);
      if (apiFields) {
        setErrors((current) => ({
          ...current,
          kategori: apiFields.kategori,
          keterangan: apiFields.keterangan,
        }));
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submittingRef.current) {
        setIsOpen(false);
        setErrors({});
        setGeneralError(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!submitMessage) {
      return;
    }

    const leaveTimer = window.setTimeout(() => {
      setIsToastLeaving(true);
    }, 2600);

    const clearTimer = window.setTimeout(() => {
      setSubmitMessage(null);
      setIsToastLeaving(false);
    }, 3000);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(clearTimer);
    };
  }, [submitMessage]);

  return (
    <>
      {submitMessage ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-20 right-6 z-50 rounded-[8px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-700 shadow-sm ${
            isToastLeaving ? "toast-exit" : "toast-enter"
          }`}
        >
          {submitMessage}
        </div>
      ) : null}

      <button
        type="button"
        onClick={openModal}
        className="interactive press inline-flex h-8 w-fit cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-surface px-3 py-1.5 font-body text-[12px] font-semibold text-[#475569] hover:bg-neutral-bg"
      >
        <span
          className="material-symbols-outlined text-[16px] text-[#64748B]"
          aria-hidden="true"
        >
          flag
        </span>
        <span>Laporkan Masalah</span>
      </button>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="flex max-h-[calc(100vh-2rem)] w-full max-w-[470px] flex-col overflow-hidden rounded-[10px] border border-borderline bg-surface text-left shadow-2xl [box-shadow:0_6px_20px_rgba(15,23,42,0.12)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-none items-start justify-between border-b border-borderline px-[18px] pt-[18px] pb-3.5">
              <div>
                <h2
                  id={dialogTitleId}
                  className="font-headline text-[17px] leading-snug font-bold text-textmain"
                >
                  Laporkan Masalah Mitra
                </h2>
                <p className="mt-1 text-[12px] text-textmuted">
                  Sampaikan laporan terkait mitra/toko BPU untuk ditinjau
                  pengelola. Maksimal 1 laporan per mitra per hari.
                </p>
              </div>

              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={closeModal}
                disabled={isSubmitting}
                className="interactive press flex items-center justify-center rounded-md p-1 text-textmuted hover:bg-pillsubtle hover:text-textmain disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden="true"
                >
                  close
                </span>
              </button>
            </div>

            <form
              className="flex min-h-0 flex-1 flex-col font-body"
              onSubmit={handleSubmit}
            >
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {generalError ? (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="rounded-[6px] border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700"
                  >
                    {generalError}
                  </div>
                ) : null}

                {partners.length === 0 ? (
                  <div
                    role="status"
                    className="rounded-[6px] border border-borderline bg-neutral-bg px-3 py-2.5 text-[12px] text-textmuted"
                  >
                    Belum ada mitra terverifikasi yang dapat dilaporkan saat
                    ini.
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor={`${formId}-partner`}
                    className="mb-1 block text-[12px] font-bold text-textmain"
                  >
                    Pilih Mitra / Toko{" "}
                    <span className="font-bold text-rose-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <select
                      id={`${formId}-partner`}
                      name="partner_id"
                      value={values.partner_id}
                      onChange={handleChange}
                      disabled={partners.length === 0 || isSubmitting}
                      className={`interactive h-[36px] w-full cursor-pointer appearance-none rounded-[6px] bg-white px-3 pr-10 text-[12px] text-textmain focus:outline-none disabled:cursor-not-allowed disabled:bg-pillsubtle disabled:opacity-70 ${
                        errors.partner_id
                          ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                          : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                      }`}
                    >
                      <option value="" disabled>
                        Pilih mitra yang ingin dilaporkan
                      </option>
                      {partners.map((partner) => (
                        <option key={partner.id} value={partner.id}>
                          {partner.name}
                        </option>
                      ))}
                    </select>
                    <span
                      className="material-symbols-outlined pointer-events-none absolute right-3 text-[17px] text-textmuted"
                      aria-hidden="true"
                    >
                      keyboard_arrow_down
                    </span>
                  </div>
                  {errors.partner_id ? (
                    <p className="mt-1 text-[11px] text-rose-600">
                      {errors.partner_id}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor={`${formId}-kategori`}
                    className="mb-1 block text-[12px] font-bold text-textmain"
                  >
                    Kategori Laporan{" "}
                    <span className="font-bold text-rose-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <select
                      id={`${formId}-kategori`}
                      name="kategori"
                      value={values.kategori}
                      onChange={handleChange}
                      disabled={
                        isLoadingCategories ||
                        categories.length === 0 ||
                        isSubmitting
                      }
                      className={`interactive h-[36px] w-full cursor-pointer appearance-none rounded-[6px] bg-white px-3 pr-10 text-[12px] text-textmain focus:outline-none disabled:cursor-not-allowed disabled:bg-pillsubtle disabled:opacity-70 ${
                        errors.kategori
                          ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                          : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                      }`}
                    >
                      <option value="" disabled>
                        {isLoadingCategories
                          ? "Memuat kategori laporan..."
                          : "Pilih kategori masalah"}
                      </option>
                      {categories.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                    <span
                      className="material-symbols-outlined pointer-events-none absolute right-3 text-[17px] text-textmuted"
                      aria-hidden="true"
                    >
                      keyboard_arrow_down
                    </span>
                  </div>
                  {categoriesError ? (
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-rose-600">
                      <span>{categoriesError}</span>
                      <button
                        type="button"
                        onClick={() => void loadCategories()}
                        className="font-semibold underline hover:text-rose-800"
                      >
                        Muat ulang
                      </button>
                    </div>
                  ) : errors.kategori ? (
                    <p className="mt-1 text-[11px] text-rose-600">
                      {errors.kategori}
                    </p>
                  ) : null}
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor={`${formId}-keterangan`}
                      className="block text-[12px] font-bold text-textmain"
                    >
                      Keterangan{" "}
                      {isNoteRequired ? (
                        <span className="font-bold text-rose-500">*</span>
                      ) : (
                        <span className="font-normal text-textmuted">
                          (Opsional)
                        </span>
                      )}
                    </label>
                    <span className="text-[11px] text-textmuted">
                      {values.keterangan.length}/{MAX_NOTE_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id={`${formId}-keterangan`}
                    name="keterangan"
                    rows={4}
                    maxLength={MAX_NOTE_LENGTH}
                    placeholder={
                      isNoteRequired
                        ? "Jelaskan detail masalah yang Anda alami..."
                        : "Tambahkan detail kejadian jika diperlukan..."
                    }
                    value={values.keterangan}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    className={`w-full resize-none rounded-[6px] bg-white p-3 text-[12px] text-textmain transition-all focus:outline-none disabled:cursor-not-allowed disabled:bg-pillsubtle disabled:opacity-70 ${
                      errors.keterangan
                        ? "border border-rose-600 focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                        : "border border-border-subtle focus:border-primary focus:ring-1 focus:ring-primary"
                    }`}
                  />
                  <p
                    className={`mt-1 text-[11px] ${
                      errors.keterangan ? "text-rose-600" : "text-textmuted"
                    }`}
                  >
                    {errors.keterangan ??
                      (isNoteRequired
                        ? "Wajib diisi untuk kategori Lainnya (maks. 500 karakter)."
                        : "Wajib diisi hanya jika memilih kategori Lainnya.")}
                  </p>
                </div>
              </div>

              <div className="mt-1 flex flex-none items-center justify-end gap-2 border-t border-borderline px-4 pt-3.5 pb-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSubmitting}
                  className="interactive press h-8 rounded-[6px] border border-border-subtle bg-transparent px-3.5 text-[12px] font-semibold whitespace-nowrap text-textmain hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    partners.length === 0 ||
                    categories.length === 0
                  }
                  aria-busy={isSubmitting}
                  className="interactive press flex h-8 items-center justify-center gap-1 rounded-[6px] bg-primary px-3.5 text-[12px] font-bold whitespace-nowrap text-white shadow-sm hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "Mengirim..." : "Kirim Laporan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
