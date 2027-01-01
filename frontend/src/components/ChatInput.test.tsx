import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setResponseLanguage } from "../features/chat/chatSlice";
import { makeStore } from "../store";
import ChatInput from "./ChatInput";

afterEach(cleanup);

describe("ChatInput", () => {
  it("does not show quick prompt suggestions", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    render(
      <Provider store={store}>
        <ChatInput onSend={vi.fn()} onStop={vi.fn()} disabled={false} isStreaming={false} />
      </Provider>,
    );

    for (const label of ["Summarize Cambodia news", "Translate Khmer text", "Explain a Khmer phrase", "Explore Cambodian startups"]) {
      expect(screen.queryByText(label)).toBeNull();
    }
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
    const box = screen.getByRole("textbox").closest(".group");
    expect(box?.className).toContain("sastra-input-border");
    expect(box?.className).toContain("rounded-[24px]");
    expect(box?.className).toContain("bg-white");
    expect(box?.className).not.toContain("border-amber-500/50");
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

  it("renders the home composer card with paperclip, mic and send arrow", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    render(
      <Provider store={store}>
        <ChatInput onSend={vi.fn()} onStop={vi.fn()} disabled={false} isStreaming={false} variant="home" />
      </Provider>,
    );

    const box = screen.getByRole("textbox").closest(".group");
    expect(box?.className).toContain("sastra-input-border");
    expect(box?.className).toContain("rounded-[24px]");
    expect(box?.className).toContain("bg-white");
    expect(box?.className).not.toContain("border-amber-500/50");
    expect(screen.getByRole("button", { name: "Attach images" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Voice language:/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Voice input" })).toBeTruthy();
    const send = screen.getByRole("button", { name: "Send message (Enter)" });
    expect(send.className).toContain("rounded-full");
    expect(send.className).toContain("w-8");
    expect(send.className).toContain("px-0");
  });

  it("accepts a drafted prompt from the home quick actions", () => {
    const store = makeStore();
    store.dispatch(setResponseLanguage("en"));
    render(
      <Provider store={store}>
        <ChatInput onSend={vi.fn()} onStop={vi.fn()} disabled={false} isStreaming={false} variant="home" />
      </Provider>,
    );

    fireEvent(
      window,
      new CustomEvent("cambo-draft", { detail: { text: "Help me brainstorm ideas about " } }),
    );
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(
      "Help me brainstorm ideas about ",
    );
  });
});
