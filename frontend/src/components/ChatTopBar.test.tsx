import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it } from "vitest";
import { makeStore } from "../store";
import ChatTopBar from "./ChatTopBar";

afterEach(cleanup);

describe("ChatTopBar", () => {
  it("keeps the chat breadcrumb without repeating the sidebar icon", () => {
    const { container } = render(
      <Provider store={makeStore()}>
        <ChatTopBar title="Current conversation" messages={[]} onNewChat={() => {}} />
      </Provider>,
    );

    expect(screen.getByRole("navigation", { name: "Conversation breadcrumb" }).textContent)
      .toContain("Chat");
    expect(container.querySelector(".lucide-message-square")).toBeNull();
    expect(container.querySelector(".lucide-sparkles")).toBeNull();
  });

  it("renders a fully transparent top bar", () => {
    const { container } = render(
      <Provider store={makeStore()}>
        <ChatTopBar title="Current conversation" messages={[]} onNewChat={() => {}} />
      </Provider>,
    );

    const header = container.querySelector("header");
    expect(header?.className).toContain("bg-transparent");
    expect(header?.className).not.toContain("backdrop-blur");
  });

  it("keeps long conversation titles intact for CSS ellipsis", () => {
    const title = "A long conversation title ".repeat(8);
    const { container } = render(
      <Provider store={makeStore()}>
        <ChatTopBar title={title} messages={[]} onNewChat={() => {}} />
      </Provider>,
    );

    const titleElement = container.querySelector("nav span:last-child");
    expect(titleElement?.textContent).toBe(title);
    expect(titleElement?.className).toContain("truncate");
  });

  it("offers the app launcher in the header", () => {
    render(
      <Provider store={makeStore()}>
        <ChatTopBar title="Current conversation" messages={[]} onNewChat={() => {}} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Apps" }));
    expect(screen.getByRole("menu", { name: "Apps" })).toBeTruthy();
  });
});
