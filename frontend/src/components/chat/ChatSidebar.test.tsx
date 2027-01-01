import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeStore } from "../../store";
import { setAuthCredentials } from "../../features/auth/authSlice";
import { saveConversation } from "../../features/conversations/conversationsSlice";
import type { SavedConversation } from "../../features/conversations/conversationsSlice";
import ChatSidebar from "./ChatSidebar";

vi.mock("../../features/workspace/workspaceApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../features/workspace/workspaceApi")>();
  return {
    ...actual,
    useListFoldersQuery: () => ({
      data: [{ id: "folder-1", name: "Khmer Empire", created_at: 1, updated_at: 1 }],
    }),
    useCreateFolderMutation: () => [vi.fn(), { isLoading: false }],
  };
});

const user = {
  id: "u1",
  email: "user@example.com",
  name: "Test User",
  role: "student" as const,
  createdAt: 0,
};

function setup() {
  const store = makeStore();
  store.dispatch(setAuthCredentials({ user, token: "tok" }));
  store.dispatch(
    saveConversation({
      sessionId: "session-1",
      userEmail: user.email,
      messages: [{ role: "user", content: "Explain Angkor Wat history", timestamp: "2026-01-01T00:00:00Z" }],
    }),
  );
  store.dispatch(
    saveConversation({
      sessionId: "session-2",
      userEmail: user.email,
      messages: [{ role: "user", content: "Translate this Khmer phrase", timestamp: "2026-01-01T00:00:00Z" }],
    }),
  );

  const onCollapse = vi.fn();
  const onNewChat = vi.fn();
  const onOpenConversation = vi.fn();
  const utils = render(
    <Provider store={store}>
      <ChatSidebar
        onCollapse={onCollapse}
        activeSessionId="session-1"
        activeTitle="Explain Angkor Wat history"
        hasActiveConversation
        onNewChat={onNewChat}
        onOpenConversation={onOpenConversation}
      />
    </Provider>,
  );

  return { store, onCollapse, onNewChat, onOpenConversation, ...utils };
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("ChatSidebar", () => {
  it("renders the brand, actions, notebooks, recent threads and settings", () => {
    setup();

    expect(screen.getByText("Sastra AI")).toBeTruthy();
    expect(screen.getByRole("button", { name: "New conversation" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Search conversations" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add document" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Khmer Empire" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Translate this Khmer phrase" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();

    const active = screen.getByRole("button", { name: "Explain Angkor Wat history" });
    expect(active.getAttribute("aria-current")).toBe("page");
  });

  it("wires collapse, new thread and opening a conversation", () => {
    const { onCollapse, onNewChat, onOpenConversation } = setup();

    fireEvent.click(screen.getByRole("button", { name: /Collapse sidebar/ }));
    expect(onCollapse).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
    expect(onNewChat).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Translate this Khmer phrase" }));
    expect(onOpenConversation).toHaveBeenCalledTimes(1);
    const opened = onOpenConversation.mock.calls[0][0] as SavedConversation;
    expect(opened.sessionId).toBe("session-2");
  });

  it("filters recent threads with the search field", () => {
    setup();

    fireEvent.click(screen.getByRole("button", { name: "Search conversations" }));
    const search = screen.getByRole("searchbox", { name: "Search conversations" });
    fireEvent.change(search, { target: { value: "Angkor" } });

    expect(screen.getByRole("button", { name: "Explain Angkor Wat history" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Translate this Khmer phrase" })).toBeNull();
  });

  it("renames and deletes a saved thread from its menu", () => {
    const { store } = setup();

    fireEvent.click(screen.getByRole("button", { name: "Conversation actions: Translate this Khmer phrase" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    const input = screen.getByRole("textbox", { name: "Rename" });
    fireEvent.change(input, { target: { value: "Khmer translation" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(store.getState().conversations.list.some((c) => c.title === "Khmer translation")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Conversation actions: Khmer translation" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(store.getState().conversations.list.some((c) => c.title === "Khmer translation")).toBe(false);
  });
});
