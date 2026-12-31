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

  it("opens a Google-style card with a 3-column favorites grid", () => {
    const menu = openMenu(setup());
    const trigger = screen.getByRole("button", { name: "Apps" });
    expect(trigger.className).toContain("rounded-full");
    expect(trigger.className).toContain("bg-stone-200/80");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    expect(menu.className).toContain("rounded-[28px]");
    expect(menu.className).toContain("w-[min(356px,calc(100vw-1.5rem))]");
    expect(menu.className).toContain("max-h-[480px]");
    expect(within(menu).getByRole("heading", { name: "Your favorites" })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: "Edit" })).toBeTruthy();

    const favorites = [
      "Account",
      "Chat",
      "Documents",
      "Learning",
      "News",
      "Settings",
      "Translate",
      "Create",
      "History",
    ];
    for (const name of favorites) {
      expect(within(menu).getByRole("menuitem", { name })).toBeTruthy();
    }
    const grid = within(menu).getAllByRole("menuitem").slice(0, favorites.length)[0].parentElement;
    expect(grid?.className).toContain("grid-cols-3");
    expect(grid?.className).toContain("gap-4");

    for (const name of ["New chat", "Pins", "Subscription"]) {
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
    expect(screen.queryByRole("menu", { name: "Apps" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Apps" })).toBeNull();
  });

  it("renders no launcher trigger or menu when already on the settings route", () => {
    window.location.hash = "#/settings";
    const { container } = render(
      <Provider store={setup()}>
        <AppLauncher />
      </Provider>,
    );
    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("button", { name: "Apps" })).toBeNull();
  });

  it("selects the Translate and Create modes from the favorites grid", () => {
    const store = setup();
    openMenu(store);
    fireEvent.click(screen.getByRole("menuitem", { name: "Translate" }));
    expect(store.getState().modes.current).toBe("translate");
    expect(window.location.hash).toBe("#/");
    expect(screen.queryByRole("menu", { name: "Apps" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Create" }));
    expect(store.getState().modes.current).toBe("image");
  });

  it("opens recent chats from the History tile", () => {
    const store = setup();
    const messages = [
      { role: "user" as const, content: "About Angkor", timestamp: new Date().toISOString() },
      { role: "assistant" as const, content: "Answer", timestamp: new Date().toISOString() },
    ];
    store.dispatch(saveConversation({ messages, sessionId: "s1" }));
    const menu = openMenu(store);
    expect(within(menu).queryByRole("menuitem", { name: /About Angkor/ })).toBeNull();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "History" }));
    fireEvent.click(within(menu).getByRole("menuitem", { name: /About Angkor/ }));
    expect(window.location.hash).toBe("#/");
    expect(store.getState().chat.sessionId).toBe("s1");
    expect(store.getState().chat.messages.map((m) => m.content)).toEqual(["About Angkor", "Answer"]);
  });

  it("runs the secondary tools", () => {
    const store = setup();
    let newChatRequests = 0;
    const onNewChat = () => newChatRequests += 1;
    window.addEventListener("cambo-new-chat", onNewChat);
    try {
      openMenu(store);
      fireEvent.click(screen.getByRole("menuitem", { name: "New chat" }));
      expect(newChatRequests).toBe(1);
      expect(screen.queryByRole("menu", { name: "Apps" })).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Apps" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Pins" }));
      expect(store.getState().ui.dock).toBe("pins");
      expect(window.location.hash).toBe("#/");

      fireEvent.click(screen.getByRole("button", { name: "Apps" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Subscription" }));
      expect(window.location.hash).toBe("#/subscription");
    } finally {
      window.removeEventListener("cambo-new-chat", onNewChat);
    }
  });

  it("lets you hide and restore favorite tiles with the Edit button", () => {
    const store = setup();
    const menu = openMenu(store);
    const edit = within(menu).getByRole("button", { name: "Edit" });
    fireEvent.click(edit);
    expect(edit.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Documents" }));
    expect(within(menu).getByRole("menuitem", { name: "Documents" }).getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(edit);
    expect(within(menu).queryByRole("menuitem", { name: "Documents" })).toBeNull();
    expect(JSON.parse(localStorage.getItem("sastra_launcher_hidden") || "[]")).toEqual(["files"]);

    fireEvent.click(edit);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Documents" }));
    fireEvent.click(edit);
    expect(within(menu).getByRole("menuitem", { name: "Documents" })).toBeTruthy();
  });
});
