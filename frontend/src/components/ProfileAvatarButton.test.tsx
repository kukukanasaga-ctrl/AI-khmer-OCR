import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthCredentials } from "../features/auth/authSlice";
import { setReplyLanguage, setResponseLanguage } from "../features/chat/chatSlice";
import { setTheme } from "../features/theme/themeSlice";
import { makeStore } from "../store";
import { TRANSLATIONS } from "../i18n/translations";
import ProfileAvatarButton from "./ProfileAvatarButton";

const api = vi.hoisted(() => ({
  data: {
    unread_count: 2,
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
  markRead: vi.fn(),
  markAllRead: vi.fn(),
}));

vi.mock("../features/notifications/notificationsApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../features/notifications/notificationsApi")>();
  return {
    ...actual,
    useGetNotificationsQuery: () => ({
      data: api.data,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useMarkNotificationReadMutation: () => [api.markRead],
    useMarkAllNotificationsReadMutation: () => [api.markAllRead, { isLoading: false }],
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = "#/";
  vi.clearAllMocks();
});

function renderProfileAvatar(showNotificationsTrigger = false) {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  store.dispatch(setReplyLanguage("auto"));
  store.dispatch(setTheme("dark"));
  store.dispatch(setAuthCredentials({
    user: {
      id: "user-1",
      email: "user@example.com",
      name: "Test User",
      role: "user",
      createdAt: 1,
    },
    token: "test-token",
  }));
  render(
    <Provider store={store}>
      <ProfileAvatarButton showNotificationsTrigger={showNotificationsTrigger} />
    </Provider>,
  );
  return store;
}

describe("profile avatar menu", () => {
  it("opens the left language flyout, updates both languages and theme, and closes on Escape", () => {
    const store = renderProfileAvatar();
    const { topbar } = TRANSLATIONS.en;
    const avatar = screen.getByRole("button", { name: topbar.account });

    fireEvent.click(avatar);
    expect(screen.getByRole("menu", { name: topbar.account })).toBeTruthy();

    fireEvent.click(screen.getByRole("menuitem", { name: topbar.language }));
    expect(screen.getByRole("menu", { name: topbar.language })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", {
      name: `${topbar.displayLanguage}: French`,
    }));
    expect(store.getState().chat.responseLanguage).toBe("fr");

    const frenchSettings = TRANSLATIONS.fr.settings;
    fireEvent.click(screen.getByRole("radio", {
      name: `${frenchSettings.prefs.replyLanguage}: English`,
    }));
    expect(store.getState().chat.replyLanguage).toBe("en");

    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: frenchSettings.themeLabel }));
    expect(store.getState().theme.current).toBe("light");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu", { name: TRANSLATIONS.fr.topbar.account })).toBeNull();
    expect(screen.queryByRole("menu", { name: TRANSLATIONS.fr.topbar.language })).toBeNull();
  });

  it("opens notifications from the menu and closes the menu on outside click", () => {
    renderProfileAvatar();
    const { topbar } = TRANSLATIONS.en;
    const avatar = screen.getByRole("button", { name: topbar.account });

    fireEvent.click(avatar);
    expect(screen.getByText("2")).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: /Notifications/ }));

    expect(screen.queryByRole("menu", { name: topbar.account })).toBeNull();
    expect(screen.getByRole("dialog", { name: topbar.notifications })).toBeTruthy();
    expect(screen.getByText("Your Pro subscription is active for 30 days.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Close notifications" }));
    expect(screen.queryByRole("dialog", { name: topbar.notifications })).toBeNull();

    fireEvent.click(avatar);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: topbar.account })).toBeNull();
  });

  it("opens notifications from the standalone header bell", () => {
    renderProfileAvatar(true);
    const { topbar } = TRANSLATIONS.en;
    const notificationButton = screen.getByRole("button", { name: topbar.notifications });
    expect(notificationButton.textContent).toContain("2");

    fireEvent.click(notificationButton);

    expect(screen.getByRole("dialog", { name: topbar.notifications })).toBeTruthy();
  });

  it("opens account settings from the Settings menu item", () => {
    renderProfileAvatar();
    const { nav, topbar } = TRANSLATIONS.en;

    fireEvent.click(screen.getByRole("button", { name: topbar.account }));
    fireEvent.click(screen.getByRole("menuitem", { name: nav.settings }));

    expect(window.location.hash).toBe("#/settings/account");
  });
});
