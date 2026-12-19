import { apiClient } from "@/lib/api/client";
import type {
  CheckoutResult,
  OrderTracking,
  PaymentSession,
  TrackOrderItem,
} from "@/lib/types/api";

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function pickString(
  sources: Array<UnknownRecord | null>,
  keys: string[],
): string | undefined {
  for (const source of sources) {
    if (!source) continue;
    for (const key of keys) {
      const value = source[key];
      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
      if (typeof value === "number" && Number.isFinite(value)) {
        return String(value);
      }
    }
  }
  return undefined;
}

function pickNumber(
  sources: Array<UnknownRecord | null>,
  keys: string[],
): number | undefined {
  for (const source of sources) {
    if (!source) continue;
    for (const key of keys) {
      const value = source[key];
      if (typeof value === "number" && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
    }
  }
  return undefined;
}

function unwrapEnvelope(raw: unknown): UnknownRecord | null {
  const root = asRecord(raw);
  if (!root) return null;
  const nestedData = asRecord(root.data);
  return nestedData ?? root;
}

function normalizeItems(sources: Array<UnknownRecord | null>): TrackOrderItem[] {
  let rawItems: unknown[] = [];

  for (const source of sources) {
    if (!source) continue;
    const candidate = source.items ?? source.order_items ?? source.invoice_items;
    if (Array.isArray(candidate) && candidate.length > 0) {
      rawItems = candidate;
      break;
    }
  }

  return rawItems
    .map((entry, index) => {
      const item = asRecord(entry);
      if (!item) return null;

      const product = asRecord(item.product);
      const qty = pickNumber([item], ["qty", "quantity"]) ?? 1;
      const unitPrice =
        pickNumber([item, product], ["unit_price", "price", "harga"]) ?? 0;
      const subtotal =
        pickNumber([item], ["subtotal", "total_price", "total"]) ??
        qty * unitPrice;

      const normalized: TrackOrderItem = {
        id: pickString([item], ["id", "product_id"]) ?? `item-${index}`,
        product_name:
          pickString(
            [item, product],
            ["product_name", "name", "nama_produk", "title"],
          ) ?? "Produk",
        qty,
        unit: pickString([item, product], ["unit", "satuan"]),
        unit_price: unitPrice,
        subtotal,
      };
      return normalized;
    })
    .filter((item): item is TrackOrderItem => item !== null);
}

// shortcut: OpenAPI BE M5 belum mendefinisikan schema response checkout/track/payments, rapikan field mapping saat contoh JSON live dari BE M5/M4 tersedia.
export function normalizeCheckoutResult(raw: unknown): CheckoutResult {
  const payload = unwrapEnvelope(raw);
  const order = asRecord(payload?.order);
  const invoice = asRecord(payload?.invoice);
  const payment = asRecord(payload?.payment);
  const sources = [payload, order, invoice, payment];

  return {
    tracking_code: pickString(sources, [
      "tracking_code",
      "kode_lacak",
      "kode",
      "track_code",
    ]),
    invoice_number:
      pickString([invoice], ["invoice_number", "nomor_invoice", "invoice_no", "number"]) ??
      pickString([payload, order], ["invoice_number", "nomor_invoice", "invoice_no"]),
    order_number:
      pickString([order], ["order_number", "nomor_order", "order_no", "number"]) ??
      pickString([payload, invoice], ["order_number", "nomor_order", "order_no"]),
    invoice_status: pickString(
      [invoice, payload],
      ["invoice_status", "payment_status", "status"],
    ),
    order_status: pickString([order, payload], ["order_status", "status"]),
    total_amount: pickNumber(sources, [
      "total_amount",
      "grand_total",
      "total",
      "amount",
    ]),
    created_at: pickString(sources, ["created_at", "issued_at"]),
    snap_token: pickString([payment, payload, invoice], ["snap_token", "token"]),
    redirect_url: pickString([payment, payload, invoice], [
      "redirect_url",
      "payment_url",
      "snap_redirect_url",
    ]),
  };
}

export function normalizeOrderTracking(
  raw: unknown,
  fallbackCode: string,
): OrderTracking {
  const payload = unwrapEnvelope(raw);
  const order = asRecord(payload?.order);
  const invoice = asRecord(payload?.invoice);
  const customer = asRecord(payload?.customer ?? order?.customer);
  const partner = asRecord(payload?.partner ?? order?.partner);
  const payment = asRecord(payload?.payment ?? invoice?.payment);
  const sources = [payload, invoice, order];

  return {
    tracking_code:
      pickString(sources, ["tracking_code", "kode_lacak", "kode"]) ??
      fallbackCode,
    invoice_number:
      pickString([invoice], ["invoice_number", "nomor_invoice", "invoice_no", "number"]) ??
      pickString([payload], ["invoice_number", "nomor_invoice", "invoice_no"]),
    order_number:
      pickString([order], ["order_number", "nomor_order", "order_no", "number"]) ??
      pickString([payload], ["order_number", "nomor_order", "order_no"]),
    invoice_status: pickString(
      [invoice, payload],
      ["invoice_status", "payment_status", "status"],
    ),
    order_status: pickString([order, payload], ["order_status", "status"]),
    created_at: pickString([order, invoice, payload], ["created_at", "issued_at"]),
    paid_at: pickString([invoice, payment, payload], ["paid_at", "settled_at"]),
    customer_name: pickString([customer, order, payload], [
      "customer_name",
      "name",
      "nama",
    ]),
    customer_phone: pickString([customer, order, payload], [
      "customer_phone",
      "phone",
      "whatsapp",
      "telepon",
    ]),
    customer_email: pickString([customer, order, payload], ["customer_email", "email"]),
    shipping_address: pickString([order, customer, payload], [
      "shipping_address",
      "address",
      "alamat",
    ]),
    partner_name:
      pickString([partner], ["partner_name", "nama_usaha", "name"]) ??
      pickString([order, payload], ["partner_name", "unit_usaha_name", "nama_usaha"]),
    items: normalizeItems([order, invoice, payload]),
    subtotal: pickNumber(sources, ["subtotal", "subtotal_amount"]),
    tax_amount: pickNumber(sources, ["tax_amount", "ppn", "tax"]),
    service_fee: pickNumber(sources, ["service_fee", "biaya_layanan", "fee"]),
    total_amount: pickNumber(sources, [
      "total_amount",
      "grand_total",
      "total",
      "amount",
    ]),
    snap_token: pickString([payment, invoice, payload], ["snap_token", "token"]),
    redirect_url: pickString([payment, invoice, payload], [
      "redirect_url",
      "payment_url",
      "snap_redirect_url",
    ]),
  };
}

export function normalizePaymentSession(raw: unknown): PaymentSession {
  const payload = unwrapEnvelope(raw);
  const payment = asRecord(payload?.payment);
  const sources = [payload, payment];

  return {
    snap_token: pickString(sources, ["snap_token", "token"]),
    redirect_url: pickString(sources, [
      "redirect_url",
      "payment_url",
      "snap_redirect_url",
    ]),
  };
}

export function isSafeHttpUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function getOrderTracking(kode: string): Promise<OrderTracking> {
  const cleanCode = kode.trim();
  const response = await apiClient.get<unknown>(
    `/track/${encodeURIComponent(cleanCode)}`,
  );
  return normalizeOrderTracking(response.data, cleanCode);
}

export async function createTrackingPayment(
  kode: string,
): Promise<PaymentSession> {
  const cleanCode = kode.trim();
  const response = await apiClient.post<unknown>(
    `/track/${encodeURIComponent(cleanCode)}/payments`,
  );
  return normalizePaymentSession(response.data);
}
