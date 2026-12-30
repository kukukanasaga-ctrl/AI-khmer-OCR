import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  it("keeps attachment, web search, model, and send controls in the compact composer", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    render(
      <Provider store={store}>
        <ChatInput onSend={vi.fn()} onStop={vi.fn()} disabled={false} isStreaming={false} />
      </Provider>,
    );

    expect(screen.getByRole("button", { name: "Add to your message" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Attach images" })).toBeTruthy();
    expect(screen.getByLabelText("AI model")).toBeTruthy();

    const webSearch = screen.getByRole("button", { name: "Web search" });
    const initiallyPressed = webSearch.getAttribute("aria-pressed");
    fireEvent.click(webSearch);
    expect(webSearch.getAttribute("aria-pressed")).not.toBe(initiallyPressed);
    expect(screen.getByRole("button", { name: "Send message (Enter)" })).toBeTruthy();
  });
});
