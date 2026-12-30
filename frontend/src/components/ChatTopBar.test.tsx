import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ChatTopBar from "./ChatTopBar";

afterEach(cleanup);

describe("ChatTopBar", () => {
  it("keeps the chat breadcrumb without repeating the sidebar icon", () => {
    const { container } = render(
      <ChatTopBar title="Current conversation" messages={[]} onNewChat={() => {}} />,
    );

    expect(screen.getByRole("navigation", { name: "Conversation breadcrumb" }).textContent)
      .toContain("Chat");
    expect(container.querySelector(".lucide-message-square")).toBeNull();
  });
});
