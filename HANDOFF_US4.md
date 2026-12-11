# HANDOFF — Frontend Modul 5 / US4 Checkout

Tanggal: 11 Desember 2026
Status: US4 belum diimplementasikan, masih tahap rencana.

## 1. Ringkasan
- Proyek: frontend katalog BPU/Araya, Next.js 16 App Router.
- US1–US3 selesai dan sudah di-push.
- US4 belum ada kode: belum ada `/checkout`, belum ada `checkoutCart`, tombol checkout di drawer masih no-op.
- User sudah menyetujui rencana minimal US4, tetapi eksekusi belum dilakukan.
- Endpoint US4 yang tersedia baru `POST /cart/checkout`.
- Belum ada endpoint order/invoice/payment/status di M5.
- Error `{"message":"Upstream provider error...","type":"api_error","code":"upstream_error"}` bukan dari API M5; itu error provider model/AI.

## 2. Lokasi & stack
- Path: `D:\frontend-modul5-ppl`
- Remote: `https://github.com/FaizKhairann/modul5ppl_FE.git`
- Next.js 16 App Router, React 19, TypeScript strict.
- Tailwind CSS v4 CSS-first; token di `app/globals.css`.
- Axios untuk API.
- Font: Plus Jakarta Sans (`font-headline`), Source Sans 3 (`font-body`).
- Ikon: Material Symbols Outlined via `<link>` di `app/layout.tsx`.

### Token warna proyek
`primary #1F3F7A`, `primary-hover #162E5B`, `neutral-bg #F6F8FB`, `surface #FFFFFF`, `borderline #D3DAE6`, `border-subtle #7B89A2`, `textmain #0F172A`, `textmuted #4B5870`, `pillsubtle #EDF1F7`, `badgeblue #E4EBF8`.

### Aturan kerja
- Satu task per giliran; berhenti setelah selesai.
- Jangan commit `PRD.md`, `AGENTS.md`, `TASKS.md`, `.env`.
- Jangan commit kecuali user minta.
- Commit message Bahasa Indonesia.
- Sebelum task selesai: `npm run lint` dan `npm run build` harus lolos.
- Jangan tambah dependency tanpa alasan.
- Jangan pakai Tailwind CDN.

## 3. Status Git
HEAD: `7a39870`

Commit terakhir:
```text
7a39870 feat: tambah produk ke keranjang
81ac730 feat: tombol keranjang dan badge navbar
b00ba34 feat: drawer keranjang
6c51f6b feat: state keranjang dari api
7bb003c feat: ganti filter unit menjadi mitra dan tombol daftar ke M3
```

Sudah di-push: `7bb003c..7a39870 main -> main`.

### Perubahan belum di-commit
Jangan di-commit sembarangan; ini sudah ada sebelum US4:
- `app/layout.tsx` — title/description “Araya System”.
- `package.json` — `next` dari `16.4.3` ke `^16.4.6`.
- `package-lock.json` — efek update Next.

Selalu cek `git status` sebelum commit.

## 4. Yang sudah selesai

### US1 — Katalog
- Halaman katalog produk/jasa.
- Filter kategori, mitra, pencarian, pagination.
- `ProductCard`, modal detail produk, `EmptyState`, `Pagination`.
- Filter unit usaha diganti filter mitra.
- Tombol daftar ke M3.

### US2 — Permintaan Layanan
- `ServiceRequestProvider` + modal permintaan layanan.
- `POST /service-requests`.
- Validasi form dan error per-field.

### US3 — Keranjang
File utama:
- `lib/api/cart.ts`
- `components/cart/CartProvider.tsx`
- `components/cart/CartDrawer.tsx`
- `components/cart/CartButton.tsx`
- `components/layout/Navbar.tsx`
- `app/page.tsx`

Fitur:
- `GET /cart`
- `POST /cart/items`
- `PATCH /cart/items/{id}`
- `DELETE /cart/items/{id}`
- Badge navbar = `badge_count`.
- Add-to-cart hanya `PRODUCT`; `SERVICE` lewat form permintaan.
- Optimistic update.
- Pending per item/produk.
- Debounce qty 280ms.
- Reconcile cart setelah pending selesai.
- Urutan item dipertahankan via `preserveItemOrder`.
- Toast sukses/gagal.
- Drawer: item, qty, hapus, subtotal dari `total_amount`.
- Border kartu guest dihapus.

### Kondisi cart saat dicek
```json
{"cart_id":1,"customer_id":1,"items":[],"badge_count":0,"total_items":0,"total_amount":0}
```

## 5. API M5

Base URL:
```text
https://servicem5be.vercel.app/api/m5/v1
```

Docs:
- Swagger: `/docs`
- OpenAPI JSON: `/docs-json`

### Endpoint tersedia
```text
/api/m5/v1/cart
/api/m5/v1/cart/checkout
/api/m5/v1/cart/items
/api/m5/v1/cart/items/{id}
/api/m5/v1/catalog/business-units
/api/m5/v1/catalog/filters
/api/m5/v1/catalog/overview
/api/m5/v1/catalog/partners
/api/m5/v1/catalog/partners/{id}
/api/m5/v1/catalog/products
/api/m5/v1/catalog/products/{id}
/api/m5/v1/events
/api/m5/v1/health
/api/m5/v1/ping
/api/m5/v1/service-requests
/api/m5/v1/service-requests/{id}
/api/m5/v1/service-requests/my
```

Tidak ada endpoint GET order/invoice/status.

### `POST /cart/checkout`
- `operationId`: `CartController_checkout_v1`
- Summary: “Checkout keranjang menjadi Order ke Modul M4 (M5-US4 / Kontrak K-04)”
- Deskripsi BE: validasi keranjang (`ITEMS_EMPTY` bila kosong), kirim order ke M4, kosongkan keranjang.
- Request body:
```json
{ "source": "website" }
```
- `CheckoutDto` hanya punya `source` (string, default `"website"`).
- Header `authorization` **required**.
- Security: `bearerAuth`.
- Response `201` **tanpa schema response**.
- Error Swagger “Required field is not provided” karena kolom `authorization` kosong, bukan body.

### Catatan auth
`PRD.md:52`:
> Auth belum ada (BE pakai `customer_id` mock); FE belum kirim `Authorization`.

Asumsi sementara: checkout dicoba **tanpa header Authorization**, sama seperti endpoint cart lain. Jika BE membalas `401`, perlu token atau route handler server.

## 6. Mockup UI/UX yang diberikan user
Mockup adalah 3 state layar:

1. **Belum Lunas / Menunggu Pembayaran**
   - Invoice: Belum Lunas
   - Order: Menunggu Pembayaran
   - Stepper Baru/Diproses/Selesai belum aktif
   - VA BNI/Mandiri, tombol salin VA
   - Tombol “Konfirmasi & Bayar Sekarang”
   - Tombol “Cetak / Unduh Invoice”

2. **Lunas / Order Baru**
   - Invoice: Lunas
   - Order: Baru
   - Stepper “Baru” aktif
   - “Pembayaran Terverifikasi • 05 Des 2026”
   - Tombol cetak

3. **Lunas / Order Selesai**
   - Invoice: Lunas
   - Order: Selesai
   - Semua stepper hijau
   - Pesan “Pesanan telah selesai dan siap diambil…”
   - Tombol cetak

### Struktur UI mockup
- Header ringkas: logo, “BPU System / Universitas Pasundan”, breadcrumb “Katalog > Checkout”, avatar “Admin BPU”.
- Main grid 8/4:
  - Kiri: judul, invoice header, informasi pemesan, daftar item, subtotal/total.
  - Kanan: metode pembayaran/VA, ringkasan total, tombol aksi.
- Warna/font mockup: Inter, `primary #002861`, `background #f8f9ff`, `outline-variant #c4c6d1`, radius 12px.

### Masalah mockup
- Di state 2 dan 3, `#confirm-pay-btn` tidak ada, tapi script tetap `confirmPayBtn.addEventListener(...)` → error JS dan listener tombol cetak tidak terpasang.
- VA masih ditampilkan setelah lunas/selesai.
- Nomor invoice/order, tanggal, nama, email, WA, VA, unit usaha masih hardcoded.
- Satu “Unit Usaha Tujuan” padahal cart bisa berisi produk dari beberapa unit.
- PPN tidak ditampilkan, padahal produk punya `tax_rates`.
- “Konfirmasi & Bayar” hanya toast, bukan aksi nyata.

### Data yang belum tersedia dari API
| Elemen UI | Sumber | Status |
|---|---|---|
| Nomor invoice/order | response checkout / GET order | Tidak ada |
| Status invoice/order | response checkout / GET order | Tidak ada |
| Nama/email/WA pemesan | auth/profil/form | Cart hanya `customer_id` |
| Unit usaha tujuan | product/order | Tidak ada di `CartItem`; cart bisa multi-unit |
| Satuan `pcs/eks` | `Product.unit` | Tidak ada di `CartItem` |
| PPN/biaya layanan | response order | Tidak ada |
| VA/payment | payment gateway | Tidak ada; PRD bilang FE tidak urus payment |
| Tanggal dibuat | response order | Tidak ada |

## 7. Keputusan yang sudah diambil
- Pakai **layout/struktur mockup**, tapi **token dan font proyek sekarang** (Araya), bukan warna/font mockup.
- US4 sekarang hanya yang didukung endpoint:
  - Halaman checkout.
  - Ringkasan cart.
  - Tombol “Buat Pesanan” → `POST /cart/checkout`.
  - Sukses generik.
  - Cetak ringkasan.
- **Tidak pakai data mock/hardcoded** untuk invoice/VA/status.
- Field tidak didukung **disembunyikan**.
- Tombol “Konfirmasi & Bayar” diganti “Buat Pesanan”.
- Payment gateway nanti: M4 → M5 → FE. FE tetap satu pintu ke M5, bukan langsung M4.
- State “Diproses/Selesai” ditunda sampai M5 punya endpoint status order.
- Checkout dibuat sebagai halaman `/checkout`, bukan modal.
- `CartProvider` tidak perlu dipindah ke layout; halaman checkout membungkus dirinya sendiri dengan `CartProvider`.
- Sukses dideteksi dari HTTP `201`, bukan response body (tidak ada schema).
- Simpan snapshot cart sebelum `refreshCart()` karena cart akan dikosongkan.

## 8. Rencana implementasi US4

### 8.1 `lib/api/cart.ts`
Tambah:
```ts
export async function checkoutCart() {
  await apiClient.post("/cart/checkout", { source: "website" });
}
```
Tidak memparse response.

### 8.2 `app/checkout/page.tsx` (baru)
Server page yang merender:
```tsx
<CartProvider>
  <CheckoutView />
</CartProvider>
```

### 8.3 `components/checkout/CheckoutView.tsx` (baru)
Client component. Isi:
- Header ringkas + breadcrumb `Katalog > Checkout`.
- State:
  - loading cart
  - error cart
  - cart kosong
  - siap checkout
  - submitting
  - sukses
  - error checkout
- Ringkasan item dari `cart.items`.
- Total dari `cart.total_amount`.
- Tombol “Buat Pesanan”:
  - disable saat submit.
  - panggil `checkoutCart()`.
  - sukses: simpan snapshot, `void refreshCart()`, tampilkan state sukses.
  - gagal: `getApiErrorMessage`, tetap di halaman checkout.
- State sukses:
  - “Pesanan Berhasil Dibuat”
  - ringkasan snapshot
  - tombol “Cetak Ringkasan” (`window.print()`)
  - tombol “Kembali ke Katalog”
- `print:hidden` untuk header dan tombol aksi.
- Tidak menampilkan VA/status/invoice/stepper/data pemesan/unit/PPN.
- Gunakan `formatRupiah`.
- Aksesibilitas: `role="alert"`, `aria-live`, `aria-busy`, label tombol.

### 8.4 `components/cart/CartDrawer.tsx`
- Import `useRouter` dari `next/navigation`.
- Tombol “Lanjut ke Checkout”:
```tsx
onClick={() => {
  closeCart();
  router.push("/checkout");
}}
```

### 8.5 Tidak diubah
- `CartProvider.tsx`
- `app/layout.tsx`
- `app/page.tsx`
- `app/globals.css`
- Tidak ada dependency baru.

## 9. Detail state & UX
- Jika `successSnapshot` ada, tampilkan state sukses walaupun cart sudah kosong/loading.
- Jika cart kosong dan belum sukses, tampilkan empty state + link katalog.
- Jika `cartError` dan cart belum ada, tampilkan retry.
- Jangan biarkan `refreshCart()` menimpa state sukses.
- Tombol submit jangan bisa diklik dua kali.
- Jangan tampilkan “Lunas”, “VA”, atau “Selesai” karena tidak ada datanya.
- Jangan tampilkan nomor invoice/order palsu.
- Teks sukses generik: “Pesanan berhasil dibuat dan diteruskan ke unit usaha. Keranjang sudah dikosongkan.”
- Jika `ITEMS_EMPTY`, tampilkan pesan dari BE.
- Print hanya ringkasan/success, header dan tombol disembunyikan.
- Mobile: grid 8/4 jadi satu kolom.

## 10. Verifikasi
- `npm run lint`
- `npm run build`
- Manual:
  - buka `/checkout` dengan cart kosong → empty state.
  - tambah produk → checkout → sukses → cart kosong.
  - checkout gagal → pesan error.
  - cetak ringkasan.
- Jangan commit sampai user minta.

### Catatan build lambat
Saat dicek:
- `fonts.googleapis.com` 200 ~0,57s.
- API health 200 ~1,9s.
- catalog products ~2,9s, filters ~2,3s.
- Jadi koneksi user **bukan** penyebab utama.
- Saat itu `next dev` masih berjalan. Build bersamaan dev server bisa rebutan `.next`.
- Saran: stop dev server dulu, lalu `npm run build`; kalau masih aneh, hapus `.next` lalu build ulang.

## 11. Blocker / pertanyaan belum final
1. **Auth checkout**: token apa, atau benar-benar anonymous? Docs bilang `authorization` required, PRD bilang auth belum ada.
2. **Sample response `201`**: meskipun tanpa schema, kalau ada contoh response bisa dipakai untuk menampilkan nomor order.
3. **Branding header**: default pakai Araya System + token sekarang; kalau mau persis mockup BPU/Inter, perlu konfirmasi.
4. **State Selesai**: butuh endpoint GET order/status dari M5; belum ada.
5. **Full invoice**: butuh data customer, unit, PPN, VA/payment, invoice/order number.

## 12. Langkah pertama untuk session baru
1. Baca handoff ini.
2. Cek `git status`; jangan sentuh/commit perubahan lama di `app/layout.tsx`, `package.json`, `package-lock.json`.
3. Konfirmasi auth checkout (token/anonymous).
4. Implementasi 4 file:
   - `lib/api/cart.ts`
   - `app/checkout/page.tsx`
   - `components/checkout/CheckoutView.tsx`
   - `components/cart/CartDrawer.tsx`
5. Jalankan `npm run lint` + `npm run build`.
6. Test manual checkout.
7. Jangan commit kecuali user minta.

Risiko utama: tanpa token, checkout bisa `401`; tanpa endpoint order/status, UI hanya bisa sampai “Pesanan berhasil dibuat”, belum bisa invoice/VA/stepper.
