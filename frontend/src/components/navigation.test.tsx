import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeStore } from "../store";
import { setAuthCredentials, type UserProfile } from "../features/auth/authSlice";
import { setResponseLanguage } from "../features/chat/chatSlice";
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

  it("shows the logo and clean top-right navigation without a greeting", () => {
    const { container } = renderWelcome();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(container.querySelector(".sastra-logo")).toBeTruthy();

    const nav = screen.getByRole("navigation");
    for (const name of ["Documents", "Learning", "News"]) {
      expect(within(nav).getByRole("link", { name })).toBeTruthy();
    }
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

  it("shows the code-drawn Sastra logo and hides it from screen readers", () => {
    const { container } = renderWelcome();
    const logo = container.querySelector(".sastra-logo");
    expect(logo).toBeTruthy();
    expect(logo?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelectorAll("img").length).toBe(0);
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
      // The quick-action pill comes before the matching shortcut circle in the DOM.
      fireEvent.click(screen.getAllByRole("button", { name: "Create images" })[0]);
      expect(store.getState().modes.current).toBe("image");
      fireEvent.click(screen.getByRole("button", { name: "Ask about files" }));
      fireEvent.click(screen.getAllByRole("button", { name: "Brainstorm" })[0]);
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
    // First visit: all shortcuts are pinned.
    expect(screen.getByRole("button", { name: "Documents" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "News" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Add shortcut" }));
    const dialog = screen.getByRole("dialog", { name: "Add shortcut" });
    const docs = within(dialog).getByRole("menuitemcheckbox", { name: "Documents" });
    expect(docs.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(docs);
    expect(within(dialog).getByRole("menuitemcheckbox", { name: "Documents" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(within(dialog).getByRole("menuitemcheckbox", { name: "News" }));
    expect(within(dialog).getByRole("menuitemcheckbox", { name: "News" }).getAttribute("aria-checked")).toBe("false");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Add shortcut" })).toBeNull();
    // Unpinned shortcuts leave the row and the choice persists for next time.
    expect(screen.queryByRole("button", { name: "Documents" })).toBeNull();
    expect(screen.queryByRole("button", { name: "News" })).toBeNull();
    expect(JSON.parse(localStorage.getItem("sastra_home_shortcuts") || "[]")).toEqual(["learn", "images", "brainstorm"]);
  });
});

