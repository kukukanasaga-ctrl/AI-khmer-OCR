import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { API_BASE, authHeaders } from "../../config/api";

export interface UserNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  related_id: string | null;
  created_at: number;
  read_at: number | null;
}

export interface NotificationsResponse {
  notifications: UserNotification[];
  unread_count: number;
}

export const notificationsApi = createApi({
  reducerPath: "notificationsApi",
  baseQuery: fetchBaseQuery({
    baseUrl: `${API_BASE}/api/notifications`,
    prepareHeaders: (headers) => {
      for (const [key, value] of Object.entries(authHeaders())) headers.set(key, value);
      return headers;
    },
  }),
  tagTypes: ["Notifications"],
  endpoints: (builder) => ({
    getNotifications: builder.query<NotificationsResponse, string>({
      query: () => "",
      providesTags: (_result, _error, userId) => [{ type: "Notifications", id: userId }],
    }),
    markNotificationRead: builder.mutation<
      { status: string },
      { userId: string; notificationId: string }
    >({
      query: ({ notificationId }) => ({
        url: `/${notificationId}/read`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, { userId }) => [{ type: "Notifications", id: userId }],
    }),
    markAllNotificationsRead: builder.mutation<{ status: string; updated: number }, string>({
      query: () => ({ url: "/read-all", method: "POST" }),
      invalidatesTags: (_result, _error, userId) => [{ type: "Notifications", id: userId }],
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = notificationsApi;
