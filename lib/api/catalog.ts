import { apiClient } from "@/lib/api/client";
import type {
  ApiSuccess,
  ApiMeta,
  BusinessUnit,
  CatalogFilters,
  CatalogOverview,
  CreatePartnerReport,
  Partner,
  Product,
  ReportCategory,
} from "@/lib/types/api";

export async function getOverview(): Promise<CatalogOverview> {
  const res =
    await apiClient.get<ApiSuccess<CatalogOverview>>("/catalog/overview");
  return res.data.data;
}

export async function getBusinessUnits(): Promise<BusinessUnit[]> {
  const res = await apiClient.get<ApiSuccess<BusinessUnit[]>>(
    "/catalog/business-units",
  );
  return res.data.data;
}

export async function getFilters(): Promise<CatalogFilters> {
  const res = await apiClient.get<ApiSuccess<CatalogFilters>>("/catalog/filters");
  return res.data.data;
}

export interface ProductQuery {
  q?: string;
  unit_usaha_id?: number;
  partner_id?: string;
  category?: string;
  type?: string;
  sort?: string;
  min_price?: number;
  max_price?: number;
  page?: number;
  per_page?: number;
}

export interface ProductList {
  products: Product[];
  meta?: ApiMeta;
  message?: string;
}

export interface PartnerQuery {
  q?: string;
  unit_usaha_id?: number;
  category?: string;
  page?: number;
  per_page?: number;
}

export interface PartnerList {
  partners: Partner[];
  meta?: ApiMeta;
}

export async function getPartners(
  params: PartnerQuery = {},
): Promise<PartnerList> {
  const res = await apiClient.get<ApiSuccess<Partner[]>>("/catalog/partners", {
    params,
  });
  return {
    partners: res.data.data,
    meta: res.data.meta,
  };
}

export async function getProducts(
  params: ProductQuery = {},
): Promise<ProductList> {
  const res = await apiClient.get<ApiSuccess<Product[]>>("/catalog/products", {
    params,
  });
  return {
    products: res.data.data,
    meta: res.data.meta,
    message: res.data.message,
  };
}

export async function getProduct(id: string): Promise<Product> {
  const res = await apiClient.get<ApiSuccess<Product>>(
    `/catalog/products/${id}`,
  );
  return res.data.data;
}

export async function getReportCategories(): Promise<ReportCategory[]> {
  const res = await apiClient.get<ApiSuccess<ReportCategory[]>>(
    "/catalog/report-categories",
  );
  return res.data.data;
}

export async function reportPartner(
  partnerId: number,
  payload: CreatePartnerReport,
): Promise<void> {
  await apiClient.post(`/catalog/partners/${partnerId}/reports`, payload);
}
