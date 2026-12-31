import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeStore } from "../store";
import ChatTopBar from "./ChatTopBar";

afterEach(cleanup);

describe("ChatTopBar", () => {
  it("does not show the conversation breadcrumb or sidebar icon", () => {
    const { container } = render(
      <Provider store={makeStore()}>
        <ChatTopBar title="Current conversation" messages={[]} onNewChat={() => {}} />
      </Provider>,
    );

    expect(screen.queryByRole("navigation", { name: "Conversation breadcrumb" })).toBeNull();
    expect(screen.queryByText("Current conversation")).toBeNull();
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

  it("shows the sidebar expand button only when the sidebar is collapsed", () => {
    const onExpand = vi.fn();
    const { rerender } = render(
      <Provider store={makeStore()}>
        <ChatTopBar
          title="Current conversation"
          messages={[]}
          onNewChat={() => {}}
          sidebarCollapsed={false}
          onExpandSidebar={onExpand}
        />
      </Provider>,
    );
    expect(screen.queryByRole("button", { name: "Expand sidebar" })).toBeNull();

    rerender(
      <Provider store={makeStore()}>
        <ChatTopBar
          title="Current conversation"
          messages={[]}
          onNewChat={() => {}}
          sidebarCollapsed
          onExpandSidebar={onExpand}
        />
      </Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(onExpand).toHaveBeenCalledTimes(1);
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
