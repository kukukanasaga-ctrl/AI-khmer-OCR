import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SidebarControlContext } from "../lib/sidebarControl";
import { makeStore } from "../store";
import ChatTopBar from "./ChatTopBar";

afterEach(cleanup);

const message = { role: "user" as const, content: "hello", timestamp: "2026-12-31T14:42:00Z" };

describe("ChatTopBar", () => {
  it("renders no bar or breadcrumb over the conversation", () => {
    const { container } = render(
      <Provider store={makeStore()}>
        <ChatTopBar title="Current conversation" messages={[message]} />
      </Provider>,
    );

    expect(container.querySelector("header")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Conversation breadcrumb" })).toBeNull();
  });

  it("keeps share and export in the actions menu", () => {
    render(
      <Provider store={makeStore()}>
        <ChatTopBar title="Current conversation" messages={[message]} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getByRole("button", { name: "Share" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export" })).toBeTruthy();
  });

  it("restores a collapsed sidebar from its floating control", () => {
    const toggle = vi.fn();
    render(
      <Provider store={makeStore()}>
        <SidebarControlContext.Provider value={{ collapsed: true, toggle }}>
          <ChatTopBar title="Current conversation" messages={[message]} />
        </SidebarControlContext.Provider>
      </Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(toggle).toHaveBeenCalledOnce();
  });
});
