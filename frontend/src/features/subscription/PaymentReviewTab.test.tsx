import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PaymentReviewTab from "./PaymentReviewTab";

const api = vi.hoisted(() => ({
  loadQr: vi.fn(),
  uploadQr: vi.fn(),
  configureWebhook: vi.fn(),
  reviewPayment: vi.fn(),
}));

vi.mock("./subscriptionApi", () => ({
  useLazyGetManualPaymentQrQuery: () => [
    api.loadQr,
    {
      currentData: { data_url: "data:image/png;base64,cXJjb2Rl" },
      isFetching: false,
      isError: false,
    },
  ],
}));

vi.mock("./adminPaymentsApi", () => ({
  useGetManualPaymentsQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetPaymentQrStatusQuery: () => ({
    data: { pro: true, telegram_configured: true, telegram_setup_available: true },
  }),
  useUploadPaymentQrMutation: () => [api.uploadQr, { isLoading: false }],
  useConfigureTelegramWebhookMutation: () => [api.configureWebhook, { isLoading: false }],
  useReviewManualPaymentMutation: () => [api.reviewPayment, { isLoading: false }],
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("payment review layout", () => {
  it("shows QR readiness, status counts, segmented filters, and the empty state", () => {
    render(
      <PaymentReviewTab
        counts={{ pending: 2, approved: 4, rejected: 1, all: 7 }}
      />,
    );

    expect(screen.getByText("Active in DB")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Configured Pro KHQR payment code" })).toBeTruthy();
    expect(screen.getByText("No payment submissions match these filters")).toBeTruthy();

    const filters = screen.getByRole("group", { name: "Filter payment submissions by status" });
    expect(within(filters).getByRole("button", { name: "Pending review (2)" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(filters).getByRole("button", { name: "Approved (4)" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(within(filters).getByRole("button", { name: "Approved (4)" }));
    expect(within(filters).getByRole("button", { name: "Approved (4)" }).getAttribute("aria-pressed")).toBe("true");
  });
});
