import { cleanup, render } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it } from "vitest";
import { makeStore } from "../store";
import { setSessionId } from "../features/chat/chatSlice";
import ChatContainer from "./ChatContainer";

afterEach(cleanup);

describe("ChatContainer", () => {
  it("matches the composer maximum width", () => {
    const { container } = render(
      <Provider store={makeStore()}>
        <ChatContainer
          messages={[]}
          isStreaming={false}
          processingStage={null}
          generationError={null}
          generationStopped={false}
          onRetry={() => {}}
          onRegenerate={() => {}}
          provider="gemini"
        />
      </Provider>,
    );

    expect(container.querySelector("div.mx-auto")?.className).toContain("max-w-[820px]");
  });

  it("does not render quick actions or suggested follow-ups for a completed reply", () => {
    const store = makeStore();
    store.dispatch(setSessionId("session-1"));
    const { container } = render(
      <Provider store={store}>
        <ChatContainer
          messages={[
            { role: "user", content: "Explain this", timestamp: "2026-12-30T10:00:00Z" },
            { role: "assistant", content: "Here is an explanation.", timestamp: "2026-12-30T10:00:01Z" },
          ]}
          isStreaming={false}
          processingStage={null}
          generationError={null}
          generationStopped={false}
          onRetry={() => {}}
          onRegenerate={() => {}}
          provider="gemini"
        />
      </Provider>,
    );

    expect(container.querySelector('[data-testid="chat-suggestions"]')).toBeNull();
  });
});
