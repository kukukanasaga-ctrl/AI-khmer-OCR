import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeStore } from "../store";
import { setAuthCredentials, type UserProfile } from "../features/auth/authSlice";
import { renameConversation, saveConversation } from "../features/conversations/conversationsSlice";
import { setResponseLanguage } from "../features/chat/chatSlice";
import { togglePin } from "../features/pin/pinSlice";
import Sidebar from "./Sidebar";
import WelcomeScreen from "./WelcomeScreen";

const member: UserProfile = { id: "usr-1", email: "dara@example.com", name: "Dara Sok", role: "member", createdAt: 0 };

function setup(user: UserProfile = member) {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  store.dispatch(setAuthCredentials({ user, token: "tok" }));
  return store;
}

const noop = () => {};

beforeEach(() => localStorage.clear());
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

describe("Sidebar", () => {
  const renderSidebar = (store: ReturnType<typeof makeStore>, onOpenSettings = noop, onOpenSearch = noop) =>
    render(
      <Provider store={store}>
        <Sidebar
          open
          collapsed={false}
          onClose={noop}
          onToggleCollapse={noop}
          onOpenSettings={onOpenSettings}
          onOpenSearch={onOpenSearch}
        />
      </Provider>,
    );

  it("places search beside the sidebar toggle and removes the brand tagline", () => {
    const onOpenSearch = vi.fn();
    const { container } = renderSidebar(setup(), noop, onOpenSearch);
    const searchButton = screen.getByRole("button", { name: "Search" });
    const headerActions = searchButton.parentElement;
    const actionButtons = headerActions?.querySelectorAll("button");

    expect(actionButtons?.[0]).toBe(searchButton);
    expect(actionButtons?.[1]?.getAttribute("aria-label")).toMatch(/^Collapse sidebar/);
    expect(container.querySelector("aside")?.textContent).not.toContain("Your Assistant for Digitizing Khmer");
    expect(screen.getAllByRole("button", { name: "Search" })).toHaveLength(1);

    fireEvent.click(searchButton);
    expect(onOpenSearch).toHaveBeenCalledOnce();
  });

  it("invites the first conversation when there are none", () => {
    renderSidebar(setup());
    expect(screen.getByText("Your conversations will appear here.")).toBeTruthy();
  });

  it("offers every destination as a route, News included", () => {
    renderSidebar(setup());
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).queryByRole("button", { name: /^Dashboard$/ })).toBeNull();
    for (const name of [/^Chat$/, /^Documents$/, /^Learning$/, /^News$/]) {
      expect(within(nav).getByRole("button", { name })).toBeTruthy();
    }
    // Settings is not a destination: it belongs to the account cluster at the bottom.
    expect(within(nav).queryByRole("button", { name: /^Settings$/ })).toBeNull();
  });

  it("does not show pinned items or a history search box", () => {
    const store = setup();
    store.dispatch(saveConversation({
      messages: [
        { role: "user", content: "About Angkor", timestamp: new Date().toISOString() },
        { role: "assistant", content: "Answer", timestamp: new Date().toISOString() },
      ],
      sessionId: "sidebar-check",
    }));
    renderSidebar(store);

    expect(screen.queryByText("PINNED")).toBeNull();
    expect(screen.queryByRole("searchbox", { name: "Search conversations" })).toBeNull();
  });

  it("keeps theme, language and settings in the account cluster", () => {
    const store = setup();
    const onOpenSettings = vi.fn();
    renderSidebar(store, onOpenSettings);

    // Not on the rail itself, so there is only one place to look for them.
    expect(screen.queryByRole("button", { name: /background$/ })).toBeNull();

    // The menu stays open, so theme and settings can be reached in one visit.
    fireEvent.click(screen.getByRole("button", { name: "User Account" }));
    fireEvent.click(screen.getByRole("button", { name: /background$/ }));
    expect(store.getState().theme.current).toBe("light"); // dark → light

    const settingsButtons = screen.getAllByRole("button", { name: /^Settings$/ });
    fireEvent.click(settingsButtons[settingsButtons.length - 1]);
    expect(onOpenSettings).toHaveBeenCalledWith("general");
  });

  it("keeps pinned messages out of the main navigation (they are in the dock)", () => {
    const store = setup();
    store.dispatch(togglePin({ role: "assistant", content: "Pinned answer", timestamp: "2026-11-29T10:00:00Z" }));
    renderSidebar(store);
    expect(screen.queryByRole("button", { name: /Bookmarks|Pinned/ })).toBeNull();
  });

  it("lists recent conversations, newest activity first, each deletable by name", () => {
    const store = setup();
    const msg = (content: string) => [
      { role: "user" as const, content, timestamp: new Date().toISOString() },
      { role: "assistant" as const, content: "answer", timestamp: new Date().toISOString() },
    ];
    store.dispatch(saveConversation({ messages: msg("About Angkor"), sessionId: "s1" }));
    store.dispatch(saveConversation({ messages: msg("Khmer grammar"), sessionId: "s2" }));
    store.dispatch(saveConversation({ messages: msg("About Angkor again"), sessionId: "s1" })); // s1 active again

    renderSidebar(store);
    const list = screen.getByRole("list");
    const titles = within(list).getAllByTestId("conversation-entry").map((b) => b.textContent);
    expect(titles[0]).toContain("About Angkor again");
    expect(titles[1]).toContain("Khmer grammar");

    // Today's conversations sit under a "Today" heading, not a raw date.
    expect(within(list).getByText("Today")).toBeTruthy();

    // Deleting asks first: Cancel keeps the conversation, Delete removes it.
    fireEvent.click(screen.getByRole("button", { name: /Delete conversation: Khmer grammar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(store.getState().conversations.list).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Delete conversation: Khmer grammar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(store.getState().conversations.list.map((c) => c.sessionId)).toEqual(["s1"]);
  });

  it("renames conversations without losing the title on save", () => {
    const store = setup();
    const messages = [
      { role: "user" as const, content: "Khmer document", timestamp: new Date().toISOString() },
      { role: "assistant" as const, content: "Response", timestamp: new Date().toISOString() },
    ];
    store.dispatch(saveConversation({ messages, sessionId: "search-1" }));
    store.dispatch(renameConversation({ id: "search-1", title: "My research" }));
    store.dispatch(saveConversation({ messages, sessionId: "search-1" }));
    renderSidebar(store);
    expect(screen.getByTestId("conversation-entry").textContent).toContain("My research");
  });
});
