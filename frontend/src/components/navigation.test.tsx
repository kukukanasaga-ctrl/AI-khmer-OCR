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
  it("does not show suggested prompt rows", () => {
    const store = setup();
    render(
      <Provider store={store}>
        <WelcomeScreen />
      </Provider>,
    );
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    const greeting = screen.getByRole("heading", { name: "Hello, Dara" });
    expect(within(greeting).getByText("Dara").className).toContain("text-amber-500");
  });

  it("hides decorative images from screen readers", () => {
    const store = setup();
    const { container } = render(
      <Provider store={store}>
        <WelcomeScreen />
      </Provider>,
    );
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs.length).toBeGreaterThan(0);
    expect(imgs.every((img) => img.getAttribute("alt") === "")).toBe(true);
  });

  it("puts the composer on the empty state when one is given", () => {
    const store = setup();
    render(
      <Provider store={store}>
        <WelcomeScreen composer={<div data-testid="composer" />} />
      </Provider>,
    );
    expect(screen.getByTestId("composer")).toBeTruthy();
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
