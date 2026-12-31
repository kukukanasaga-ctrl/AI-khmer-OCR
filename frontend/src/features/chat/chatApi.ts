import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type {
  AskResponse,
  RagDocument,
  ToolDescriptor,
  Message,
} from "../../types/chat";

import { API_BASE, authHeaders } from "../../config/api";

export const chatApi = createApi({
  reducerPath: "chatApi",
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE,
    prepareHeaders: (headers) => {
      for (const [k, v] of Object.entries(authHeaders())) headers.set(k, v);
      return headers;
    },
  }),
  tagTypes: ["Health", "Documents"],
  endpoints: (builder) => ({
    askOnce: builder.mutation<AskResponse, { question: string }>({
      query: (body) => ({
        url: "/api/ask",
        method: "POST",
        body,
      }),
    }),
    clearSession: builder.mutation<{ message: string }, string>({
      query: (sessionId) => ({
        url: `/api/chat/${sessionId}`,
        method: "DELETE",
      }),
    }),
    // Restore a session's transcript from the server (includes image attachments,
    // which the localStorage cache strips). Used after login / on another device.
    getMessages: builder.query<{ session_id: string; messages: Message[] }, string>({
      query: (sessionId) => `/api/chat/${sessionId}/messages`,
      transformResponse: (res: { session_id: string; messages: Array<Record<string, unknown>> }) => ({
        session_id: res.session_id,
        messages: res.messages.map((m) => ({
          ...m,
          // Server stores a float epoch; Message.timestamp is an ISO string.
          timestamp:
            typeof m.timestamp === "number"
              ? new Date(m.timestamp * 1000).toISOString()
              : (m.timestamp as string),
        })) as Message[],
      }),
    }),
    checkHealth: builder.query<{ status: string; ok: boolean }, void>({
      query: () => "/health",
      providesTags: ["Health"],
    }),

    // --- RAG documents ---
    listDocuments: builder.query<RagDocument[], void>({
      query: () => "/api/documents",
      transformResponse: (res: { documents: RagDocument[] }) => res.documents,
      providesTags: ["Documents"],
    }),
    uploadDocument: builder.mutation<RagDocument, { file: File; name?: string }>({
      query: ({ file, name }) => {
        const fd = new FormData();
        fd.append("file", file);
        if (name) fd.append("name", name);
        return { url: "/api/documents/upload", method: "POST", body: fd };
      },
      invalidatesTags: ["Documents"],
    }),
    ingestUrl: builder.mutation<RagDocument, { url: string; name?: string }>({
      query: (body) => ({
        url: "/api/documents/url",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Documents"],
    }),
    deleteDocument: builder.mutation<{ message: string }, string>({
      query: (id) => ({
        url: `/api/documents/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Documents"],
    }),

    // --- Tools ---
    listTools: builder.query<ToolDescriptor[], void>({
      query: () => "/api/tools",
      transformResponse: (res: { tools: ToolDescriptor[] }) => res.tools,
    }),
  }),
});

export const {
  useAskOnceMutation,
  useClearSessionMutation,
  useGetMessagesQuery,
  useCheckHealthQuery,
  useListDocumentsQuery,
  useUploadDocumentMutation,
  useIngestUrlMutation,
  useDeleteDocumentMutation,
  useListToolsQuery,
} = chatApi;
