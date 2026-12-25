import {
  apiClient,
  getApiErrorFields,
  getApiErrorMessage,
} from "@/lib/api/client";
import type { ApiSuccess, CreateServiceRequest } from "@/lib/types/api";

export interface ServiceRequestItem {
  id: number;
  unit_usaha_id: number;
  partner_id?: string;
  service_id?: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  title: string;
  description: string;
  m4_forwarded?: boolean;
  m4_service_request?: unknown;
  created_at?: string;
  updated_at?: string;
}

export async function createServiceRequest(payload: CreateServiceRequest) {
  try {
    const response = await apiClient.post<ApiSuccess<ServiceRequestItem>>(
      "/service-requests",
      payload,
    );

    return response.data.data;
  } catch (error) {
    throw {
      message: getApiErrorMessage(error),
      fields: getApiErrorFields(error),
    };
  }
}
