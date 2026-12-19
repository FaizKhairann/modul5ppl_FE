import EmptyState from "@/components/catalog/EmptyState";
import CategoryFilter from "@/components/catalog/CategoryFilter";
import CartDrawer from "@/components/cart/CartDrawer";
import { CartProvider } from "@/components/cart/CartProvider";
import PartnerFilter from "@/components/catalog/PartnerFilter";
import { ProductCard } from "@/components/catalog/ProductCard";
import Pagination from "@/components/catalog/Pagination";
import ReportPartnerModal from "@/components/catalog/ReportPartnerModal";
import ServiceRequestLauncher from "@/components/catalog/ServiceRequestLauncher";
import { ServiceRequestProvider } from "@/components/catalog/ServiceRequestProvider";
import { Navbar } from "@/components/layout/Navbar";
import {
  getBusinessUnits,
  getFilters,
  getPartners,
  getProducts,
  getReportCategories,
} from "@/lib/api/catalog";

const PRODUCTS_PER_PAGE = 8;

interface Props {
  searchParams?:
    | { [key: string]: string | string[] | undefined }
    | Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function Home({ searchParams }: Props) {
  const resolvedSearchParams =
    searchParams && typeof searchParams === "object" && "then" in searchParams
      ? await searchParams
      : (searchParams ?? {});

  const pageParam = Array.isArray(resolvedSearchParams.page)
    ? resolvedSearchParams.page[0]
    : resolvedSearchParams.page;

  const queryParam = Array.isArray(resolvedSearchParams.q)
    ? resolvedSearchParams.q[0]
    : resolvedSearchParams.q;

  const categoryParam = Array.isArray(resolvedSearchParams.category)
    ? resolvedSearchParams.category[0]
    : resolvedSearchParams.category;

  const partnerParam = Array.isArray(resolvedSearchParams.partner_id)
    ? resolvedSearchParams.partner_id[0]
    : resolvedSearchParams.partner_id;

  const page = pageParam ? Number(pageParam) : 1;
  const query = queryParam?.trim() || undefined;
  const categoryQuery = categoryParam?.trim() || undefined;
  const activePartnerId = partnerParam?.trim() || undefined;

  const [filters, businessUnits, partnerList, productList, reportCategories] =
    await Promise.all([
      getFilters(),
      getBusinessUnits(),
      getPartners({ per_page: 20 }),
      // shortcut: pakai 8 item per halaman agar sesuai prototype UI/UX saat ini.
      getProducts({
        per_page: PRODUCTS_PER_PAGE,
        q: query,
        category: categoryQuery,
        partner_id: activePartnerId,
        page,
      }),
      getReportCategories().catch(() => []),
    ]);

  const partners = Array.isArray(partnerList.partners) ? partnerList.partners : [];
  const products = Array.isArray(productList.products) ? productList.products : [];
  const totalProducts = productList.meta?.total ?? products.length;
  const categories = filters.categories ?? [];
  const activeCategory = categoryQuery
    ? categories.find(
        (category) => category.toLowerCase() === categoryQuery.toLowerCase(),
      ) ?? categoryQuery
    : undefined;
  const activePartner = activePartnerId
    ? partners.find((partner) => partner.partner_id === activePartnerId)
    : undefined;
  const activePartnerLabel = activePartner?.name ?? activePartnerId;
  const isEmpty = products.length === 0;
  const totalPages = productList.meta?.total_pages ?? 1;
  const activeFilterLabels = [
    query ? `kata kunci "${query}"` : null,
    activePartnerLabel ? `mitra ${activePartnerLabel}` : null,
    activeCategory
      ? `kategori ${activeCategory === "SERVICE" ? "Jasa" : activeCategory === "PRODUCT" ? "Produk" : activeCategory}`
      : null,
  ].filter(Boolean) as string[];

  const emptyDescription = activePartnerLabel
    ? activeFilterLabels.length === 1
      ? `Belum ada produk atau jasa dari mitra ${activePartnerLabel}. Data mitra sudah tersinkron dari Modul 3; relasi produk ke mitra belum tersedia karena Modul 4 belum terhubung ke Modul 3.`
      : `Tidak ada produk yang cocok dengan ${activeFilterLabels.join(" + ")}. Data mitra sudah tersinkron dari Modul 3; relasi produk ke mitra belum tersedia karena Modul 4 belum terhubung ke Modul 3.`
    : activeFilterLabels.length > 0
      ? `Tidak ada produk yang cocok dengan ${activeFilterLabels.join(" + ")}. Coba ubah pencarian atau reset filter untuk melihat semua produk.`
      : undefined;

  return (
    <CartProvider>
      <Navbar initialQuery={query} />

      <main className="mx-auto w-full max-w-[1440px] px-4 pt-[80px] pb-12 sm:px-6 xl:px-8">
        <ServiceRequestProvider>
        <section className="mb-6">
          <div className="rounded-[10px] border border-borderline bg-surface p-[18px] sm:p-5">
            <div className="flex flex-col justify-between gap-2.5 md:flex-row md:items-center">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-badgeblue px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Portal Resmi ERP ARAYA
                  </span>
                  <span className="text-[12px] text-textmuted">•</span>
                  <span className="text-[12px] text-textmuted">
                    Katalog Komersial Unit Usaha Terpadu
                  </span>
                </div>

                <h1 className="font-headline text-[22px] leading-snug font-bold text-textmain sm:text-[24px]">
                  Katalog Produk & Jasa 
                </h1>

                <p className="mt-0.5 text-[13px] text-textmuted sm:text-[14px]">
                  Jelajahi layanan dan produk resmi dari unit usaha Araya System 
                  Universitas Pasundan.
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <div className="flex items-center gap-3 rounded-lg border border-borderline bg-neutral-bg px-3 py-1.5 sm:px-3.5 sm:py-2">
                  <div className="text-left">
                    <div className="text-[11px] font-medium tracking-wider text-textmuted uppercase">
                      Total Item Aktif
                    </div>
                    <div className="font-headline text-[18px] leading-tight font-bold text-textmain">
                      {totalProducts} Komoditas
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-[26px] text-primary">
                    inventory_2
                  </span>
                </div>
              </div>
            </div>

            <PartnerFilter partners={partners} activePartnerId={activePartnerId} />
            <CategoryFilter categories={categories} activeCategory={activeCategory} />

            <div className="mt-3 text-[12px] text-textmuted sm:text-[13px]">
              Menampilkan katalog dari {partners.length} mitra terverifikasi.
            </div>
          </div>
        </section>

          {isEmpty ? (
            <div className="min-h-[440px]">
              <EmptyState
                title={productList.message ?? undefined}
                description={emptyDescription}
                actionLabel={activeFilterLabels.length > 0 ? "Reset Pencarian & Filter" : undefined}
              />
            </div>
          ) : (
            <>
              <section className="grid min-h-[320px] grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </section>

              <Pagination
                page={page}
                perPage={PRODUCTS_PER_PAGE}
                totalItems={totalProducts}
                totalPages={totalPages}
              />
            </>
          )}

          <footer className="relative mt-8 flex flex-col items-center justify-between gap-3 border-t border-borderline pt-6 text-[12px] text-textmuted sm:flex-row">
            <ReportPartnerModal
              partners={partners}
              initialCategories={reportCategories}
              defaultPartnerId={activePartner?.id}
            />
            <div className="text-center md:absolute md:left-1/2 md:-translate-x-1/2">
              © 2026 Araya System Universitas Pasundan
            </div>
          </footer>

          <ServiceRequestLauncher businessUnits={businessUnits} />
        </ServiceRequestProvider>
      </main>

      <CartDrawer />
    </CartProvider>
  );
}
