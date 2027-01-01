import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import NotificationCenter from "./NotificationCenter";

const api = vi.hoisted(() => ({
  markRead: vi.fn(),
  markAllRead: vi.fn(),
}));

vi.mock("./notificationsApi", () => ({
  useGetNotificationsQuery: () => ({
    data: {
      unread_count: 1,
      notifications: [{
        id: "notification-1",
        kind: "payment_approved",
        title: "Pro payment approved",
        body: "Your Pro subscription is active for 30 days.",
        related_id: "payment-1",
        created_at: 1_700_000_000,
        read_at: null,
      }],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useMarkNotificationReadMutation: () => [api.markRead],
  useMarkAllNotificationsReadMutation: () => [api.markAllRead, { isLoading: false }],
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("notification center", () => {
  it("shows unread payment decisions and marks them read for the current user", () => {
    api.markRead.mockReturnValue({ unwrap: () => Promise.resolve({ status: "ok" }) });
    render(<NotificationCenter userId="user-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Notifications, 1 unread" }));
    expect(screen.getByRole("dialog", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByText("Your Pro subscription is active for 30 days.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Mark Pro payment approved as read" }));
    expect(api.markRead).toHaveBeenCalledWith({
      userId: "user-1",
      notificationId: "notification-1",
    });
  });

  it("does not show the notification center to signed-out users", () => {
    const { container } = render(<NotificationCenter userId={null} />);
    expect(container.firstChild).toBeNull();
  });
});
