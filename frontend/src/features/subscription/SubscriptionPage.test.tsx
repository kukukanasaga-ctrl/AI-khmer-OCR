import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeStore } from "../../store";
import { setAuthCredentials } from "../auth/authSlice";
import SubscriptionPage from "./SubscriptionPage";

const api = vi.hoisted(() => ({
  getQr: vi.fn(),
  submit: vi.fn(),
}));

vi.mock("./subscriptionApi", async (importOriginal) => ({
  ...await importOriginal<typeof import("./subscriptionApi")>(),
  useGetPlansQuery: () => ({
    data: {
      manual_payments_enabled: true,
      plans: [
        { id: "free", name: "Free", price: 0, currency: "USD", interval: "month", features: [] },
        { id: "pro", name: "Pro", price: 9, currency: "USD", interval: "month", features: [] },
        { id: "team", name: "Team", price: 29, currency: "USD", interval: "month", features: [] },
      ],
    },
  }),
  useGetStatusQuery: () => ({ data: { plan: "free", status: "inactive", expires_at: null } }),
  useLazyGetManualPaymentQrQuery: () => [
    api.getQr,
    { currentData: { data_url: "data:image/png;base64,cXJjb2Rl" }, isFetching: false },
  ],
  useSubmitManualPaymentMutation: () => [api.submit, { isLoading: false }],
  useVerifyPaymentMutation: () => [vi.fn()],
}));

function renderPage() {
  const store = makeStore();
  store.dispatch(setAuthCredentials({
    user: { id: "user-1", email: "user@example.com", name: "User", role: "member", createdAt: 0 },
    token: "test-token",
  }));
  return render(
    <Provider store={store}>
      <SubscriptionPage />
    </Provider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

describe("manual payment QR dialog", () => {
  it("automatically closes the QR after two minutes", async () => {
    vi.useFakeTimers();
    api.getQr.mockImplementation(() => ({
      unwrap: () => Promise.resolve({ data_url: "data:image/png;base64,cXJjb2Rl" }),
    }));
    renderPage();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Upgrade to Pro/ }));
      await Promise.resolve();
    });
    expect(screen.getByRole("dialog")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the proof form open when the QR timer has elapsed", async () => {
    vi.useFakeTimers();
    api.getQr.mockImplementation(() => ({
      unwrap: () => Promise.resolve({ data_url: "data:image/png;base64,cXJjb2Rl" }),
    }));
    renderPage();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Upgrade to Pro/ }));
      await Promise.resolve();
    });
    fireEvent.click(screen.getByRole("button", { name: "I’ve paid" }));
    expect(screen.getByRole("heading", { name: "Submit payment proof" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByLabelText(/Payment screenshot/)).toBeTruthy();
  });
});
