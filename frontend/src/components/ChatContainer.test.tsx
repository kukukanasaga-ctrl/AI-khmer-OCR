import { cleanup, render } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it } from "vitest";
import { makeStore } from "../store";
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
          onSend={() => {}}
          provider="gemini"
        />
      </Provider>,
    );

    expect(container.querySelector("div.mx-auto")?.className).toContain("max-w-[820px]");
  });
});
