import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setResponseLanguage } from "../features/chat/chatSlice";
import { makeStore } from "../store";
import ChatInput from "./ChatInput";

afterEach(cleanup);

describe("ChatInput quick prompts", () => {
  it("floats the prompt buttons in from right to left with a stagger", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    render(
      <Provider store={store}>
        <ChatInput onSend={vi.fn()} onStop={vi.fn()} disabled={false} isStreaming={false} showQuickPrompts />
      </Provider>,
    );

    const first = screen.getByRole("button", { name: "Summarize Cambodia news" });
    const second = screen.getByRole("button", { name: "Translate Khmer text" });
    expect(first.className).toContain("animate-float-in-left");
    expect(first.style.animationDelay).toBe("0ms");
    expect(second.style.animationDelay).toBe("90ms");
  });

  it("sends the prompt when a quick prompt is selected", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    const onSend = vi.fn();
    render(
      <Provider store={store}>
        <ChatInput onSend={onSend} onStop={vi.fn()} disabled={false} isStreaming={false} showQuickPrompts />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Summarize Cambodia news" }));
    expect(onSend).toHaveBeenCalledWith("Summarize the latest major news in Cambodia and cite your sources.");
  });

  it("keeps the composer uncluttered and moves model and web search into the plus menu", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    const initiallyEnabled = store.getState().chat.useTools;
    render(
      <Provider store={store}>
        <ChatInput onSend={vi.fn()} onStop={vi.fn()} disabled={false} isStreaming={false} />
      </Provider>,
    );

    expect(screen.getByRole("button", { name: "Add to your message" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Attach images" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send message (Enter)" })).toBeTruthy();
    expect(screen.queryByText("SASTRA AI can make mistakes. Verify important information.")).toBeNull();
    expect(screen.getByRole("textbox").closest(".group")?.className).toContain("border-amber-500/50");
    expect(screen.queryByRole("button", { name: "Web search" })).toBeNull();
    expect(screen.queryByLabelText("AI model")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Add to your message" }));
    const menu = screen.getByRole("dialog", { name: "Add to your message" });
    expect(within(menu).getByRole("button", { name: /AI Models/ })).toBeTruthy();
    const webSearch = within(menu).getByRole("button", { name: "Web search" });
    expect(webSearch.getAttribute("aria-pressed")).toBe(String(initiallyEnabled));
    fireEvent.click(webSearch);
    expect(store.getState().chat.useTools).toBe(!initiallyEnabled);
  });
});
