import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { API_BASE, authHeaders } from "../../config/api";

export interface ManualPayment {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  plan_id: string;
  amount: number;
  currency: string;
  status: "pending" | "approved" | "rejected";
  reference: string;
  screenshot_filename: string;
  created_at: number;
  reviewed_at: number | null;
  reviewer_id: string | null;
  review_note: string;
}

export interface PaymentFilter {
  status?: string;
  from_ts?: number;
  to_ts?: number;
  limit?: number;
  offset?: number;
}

export interface PaymentCounts {
  pending: number;
  approved: number;
  rejected: number;
  all: number;
}

export const adminPaymentsApi = createApi({
  reducerPath: "adminPaymentsApi",
  baseQuery: fetchBaseQuery({
    baseUrl: `${API_BASE}/api/admin/payments`,
    prepareHeaders: (headers) => {
      for (const [key, value] of Object.entries(authHeaders())) headers.set(key, value);
      return headers;
    },
  }),
  tagTypes: ["ManualPayments", "PaymentQr"],
  endpoints: (builder) => ({
    getManualPayments: builder.query<ManualPayment[], PaymentFilter>({
      query: (filter) => ({ url: "", params: filter }),
      providesTags: ["ManualPayments"],
    }),
    getManualPaymentCounts: builder.query<PaymentCounts, void>({
      query: () => "/counts",
      providesTags: ["ManualPayments"],
    }),
    getPaymentQrStatus: builder.query<{
      pro: boolean;
      telegram_configured: boolean;
      telegram_setup_available: boolean;
    }, void>({
      query: () => "/qr",
      providesTags: ["PaymentQr"],
    }),
    uploadPaymentQr: builder.mutation<{ plan_id: string; configured: boolean }, File>({
      query: (file) => {
        const body = new FormData();
        body.append("file", file);
        return { url: "/qr/pro", method: "PUT", body };
      },
      invalidatesTags: ["PaymentQr"],
    }),
    configureTelegramWebhook: builder.mutation<{ configured: boolean }, void>({
      query: () => ({ url: "/telegram-webhook", method: "POST" }),
    }),
    reviewManualPayment: builder.mutation<
      { id: string; status: "approved" | "rejected"; email_status: "sent" | "failed" | "not_configured" },
      { id: string; decision: "approved" | "rejected"; note: string }
    >({
      query: ({ id, ...body }) => ({ url: `/${id}/decision`, method: "POST", body }),
      invalidatesTags: ["ManualPayments"],
    }),
  }),
});

export const {
  useGetManualPaymentsQuery,
  useGetManualPaymentCountsQuery,
  useGetPaymentQrStatusQuery,
  useUploadPaymentQrMutation,
  useConfigureTelegramWebhookMutation,
  useReviewManualPaymentMutation,
} = adminPaymentsApi;
