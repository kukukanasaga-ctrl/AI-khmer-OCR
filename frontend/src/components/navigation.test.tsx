import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeStore } from "../store";
import { setAuthCredentials, type UserProfile } from "../features/auth/authSlice";
import { saveConversation } from "../features/conversations/conversationsSlice";
import { setResponseLanguage } from "../features/chat/chatSlice";
import AppLauncher from "./AppLauncher";
import WelcomeScreen from "./WelcomeScreen";

const member: UserProfile = { id: "usr-1", email: "dara@example.com", name: "Dara Sok", role: "member", createdAt: 0 };

function setup(user: UserProfile = member) {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  store.dispatch(setAuthCredentials({ user, token: "tok" }));
  return store;
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/";
});
afterEach(cleanup);

describe("WelcomeScreen", () => {
  const renderWelcome = (store = setup(), composer?: ReactNode) =>
    render(
      <Provider store={store}>
        <WelcomeScreen composer={composer} />
      </Provider>,
    );

  it("shows the emblem, greeting, and clean top-right navigation", () => {
    renderWelcome();
    expect(screen.queryByRole("list")).toBeNull();
    const greeting = screen.getByRole("heading", { name: "Hello, Dara" });
    expect(within(greeting).getByText("Dara").className).toContain("text-amber-500");

    const nav = screen.getByRole("navigation");
    for (const name of ["Documents", "Learning", "News"]) {
      expect(within(nav).getByRole("link", { name })).toBeTruthy();
    }
    expect(within(nav).getByRole("button", { name: "Apps" })).toBeTruthy();
    expect(within(nav).getByRole("button", { name: "User Account" })).toBeTruthy();
  });

  it("hides the News link for guests", () => {
    const guest: UserProfile = { ...member, id: "guest-1", role: "guest", name: "Guest" };
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    store.dispatch(setAuthCredentials({ user: guest, token: "guest", isGuest: true }));
    renderWelcome(store);
    const nav = screen.getByRole("navigation");
    expect(within(nav).queryByRole("link", { name: "News" })).toBeNull();
    expect(within(nav).getByRole("link", { name: "Documents" })).toBeTruthy();
  });

  it("opens each app from the top-right text links", () => {
    renderWelcome();
    const nav = screen.getByRole("navigation");
    fireEvent.click(within(nav).getByRole("link", { name: "Documents" }));
    expect(window.location.hash).toBe("#/files");
    fireEvent.click(within(nav).getByRole("link", { name: "Learning" }));
    expect(window.location.hash).toBe("#/learn");
    fireEvent.click(within(nav).getByRole("link", { name: "News" }));
    expect(window.location.hash).toBe("#/news");
  });

  it("opens the account page from the avatar, and sign-in for guests", () => {
    const store = setup();
    const { unmount } = renderWelcome(store);
    fireEvent.click(screen.getByRole("button", { name: "User Account" }));
    expect(window.location.hash).toBe("#/settings/account");
    unmount();
    cleanup();

    const guest: UserProfile = { ...member, id: "guest-1", role: "guest", name: "Guest" };
    const guestStore = makeStore();
    guestStore.dispatch(setResponseLanguage("en"));
    guestStore.dispatch(setAuthCredentials({ user: guest, token: "guest", isGuest: true }));
    renderWelcome(guestStore);
    fireEvent.click(screen.getByRole("button", { name: "User Account" }));
    expect(guestStore.getState().auth.authModalOpen).toBe(true);
  });

  it("hides decorative images from screen readers", () => {
    const { container } = renderWelcome();
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs.length).toBeGreaterThan(0);
    expect(imgs.every((img) => img.getAttribute("alt") === "")).toBe(true);
  });

  it("puts the composer on the empty state when one is given", () => {
    renderWelcome(setup(), <div data-testid="composer" />);
    expect(screen.getByTestId("composer")).toBeTruthy();
  });

  it("runs quick actions and drafts prompts into the composer", () => {
    const store = setup();
    const drafts: string[] = [];
    const onDraft = (e: Event) => drafts.push((e as CustomEvent<{ text: string }>).detail.text);
    window.addEventListener("cambo-draft", onDraft);
    try {
      renderWelcome(store);
      fireEvent.click(screen.getByRole("button", { name: "Create images" }));
      expect(store.getState().modes.current).toBe("image");
      fireEvent.click(screen.getByRole("button", { name: "Ask about files" }));
      fireEvent.click(screen.getByRole("button", { name: "Brainstorm" }));
      expect(drafts).toEqual([
        "Create an image of ",
        "@",
        "Help me brainstorm ideas about ",
      ]);
    } finally {
      window.removeEventListener("cambo-draft", onDraft);
    }
  });

  it("pins and unpins shortcuts from the Add shortcut button", () => {
    const store = setup();
    renderWelcome(store);
    fireEvent.click(screen.getByRole("button", { name: "Add shortcut" }));
    const dialog = screen.getByRole("dialog", { name: "Add shortcut" });
    const docs = within(dialog).getByRole("menuitemcheckbox", { name: "Documents" });
    expect(docs.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(docs);
    expect(within(dialog).getByRole("menuitemcheckbox", { name: "Documents" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(dialog).getByRole("menuitemcheckbox", { name: "News" }));
    expect(within(dialog).getByRole("menuitemcheckbox", { name: "News" }).getAttribute("aria-checked")).toBe("true");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Add shortcut" })).toBeNull();
    // Pinned shortcuts join the row below the chips and persist for next time.
    expect(screen.getByRole("button", { name: "Documents" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "News" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("sastra_home_shortcuts") || "[]")).toEqual(["files", "news"]);
  });
});

describe("AppLauncher", () => {
  const openMenu = (store: ReturnType<typeof makeStore>) => {
    render(
      <Provider store={store}>
        <AppLauncher />
      </Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    return screen.getByRole("menu", { name: "Apps" });
  };

  it("opens an app dropdown with Chat, Documents, Learning, News and Settings", () => {
    const menu = openMenu(setup());
    for (const name of [/^Chat$/, /^Documents$/, /^Learning$/, /^News$/, /^Settings$/]) {
      expect(within(menu).getByRole("menuitem", { name })).toBeTruthy();
    }
  });

  it("hides News for guests", () => {
    const guest: UserProfile = { ...member, id: "guest-1", role: "guest", name: "Guest" };
    const store = makeStore();
    store.dispatch(setAuthCredentials({ user: guest, token: "guest", isGuest: true }));
    const menu = openMenu(store);
    expect(within(menu).queryByRole("menuitem", { name: /^News$/ })).toBeNull();
    expect(within(menu).getByRole("menuitem", { name: /^Documents$/ })).toBeTruthy();
  });

  it("opens each app on its own single page and closes the dropdown", () => {
    openMenu(setup());
    fireEvent.click(screen.getByRole("menuitem", { name: "Learning" }));
    expect(window.location.hash).toBe("#/learn");
    expect(screen.queryByRole("menu", { name: "Apps" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Documents" }));
    expect(window.location.hash).toBe("#/files");

    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "News" }));
    expect(window.location.hash).toBe("#/news");

    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Settings" }));
    expect(window.location.hash).toBe("#/settings");
  });

  it("lists recent conversations and opens one", () => {
    const store = setup();
    const messages = [
      { role: "user" as const, content: "About Angkor", timestamp: new Date().toISOString() },
      { role: "assistant" as const, content: "Answer", timestamp: new Date().toISOString() },
    ];
    store.dispatch(saveConversation({ messages, sessionId: "s1" }));
    const menu = openMenu(store);
    fireEvent.click(within(menu).getByRole("menuitem", { name: /About Angkor/ }));
    expect(window.location.hash).toBe("#/");
    expect(store.getState().chat.sessionId).toBe("s1");
    expect(store.getState().chat.messages.map((m) => m.content)).toEqual(["About Angkor", "Answer"]);
  });
});
