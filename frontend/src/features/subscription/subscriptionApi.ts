import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { API_BASE, authHeaders } from "../../config/api";

export interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  interval: string;
  features: string[];
}

export interface SubscriptionStatus {
  plan: string;
  status: string;
  expires_at: number | null;
}

export interface SubscriptionInfo {
  plan: string;
  status: string;
  expires_at: number | null;
}

export interface CheckoutResponse {
  tran_id: string;
  /** PayWay purchase URL. The browser posts `fields` here to open the checkout page. */
  action_url: string;
  fields: Record<string, string>;
}

export interface VerifyPaymentResponse {
  tran_id: string;
  status: "paid" | "pending" | "failed" | "unknown";
  plan: string;
  subscription: SubscriptionInfo;
}

export const subscriptionApi = createApi({
  reducerPath: "subscriptionApi",
  baseQuery: fetchBaseQuery({
    baseUrl: `${API_BASE}/api/subscription`,
    prepareHeaders: (headers) => {
      for (const [k, v] of Object.entries(authHeaders())) headers.set(k, v);
      return headers;
    },
  }),
  tagTypes: ["Subscription"],
  endpoints: (b) => ({
    getPlans: b.query<{ plans: Plan[]; payments_enabled?: boolean }, void>({
      query: () => "/plans",
    }),
    getStatus: b.query<SubscriptionStatus, void>({
      query: () => "/status",
      providesTags: ["Subscription"],
    }),
    createCheckout: b.mutation<CheckoutResponse, { plan_id: string }>({
      query: (body) => ({
        url: "/payway/checkout",
        method: "POST",
        body,
      }),
    }),
    verifyPayment: b.mutation<VerifyPaymentResponse, { tran_id: string }>({
      query: (body) => ({
        url: "/payway/verify",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Subscription"],
    }),
    subscribe: b.mutation<SubscriptionStatus, { plan_id: string }>({
      query: (body) => ({
        url: "/subscribe",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Subscription"],
    }),
  }),
});

export const {
  useGetPlansQuery,
  useGetStatusQuery,
  useCreateCheckoutMutation,
  useVerifyPaymentMutation,
  useSubscribeMutation,
} = subscriptionApi;
