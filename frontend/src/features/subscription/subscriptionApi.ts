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
    getPlans: b.query<{ plans: Plan[] }, void>({
      query: () => "/plans",
    }),
    getStatus: b.query<SubscriptionStatus, void>({
      query: () => "/status",
      providesTags: ["Subscription"],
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

export const { useGetPlansQuery, useGetStatusQuery, useSubscribeMutation } = subscriptionApi;
