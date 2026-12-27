import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setResponseLanguage } from "../features/chat/chatSlice";
import { makeStore } from "../store";
import WelcomeScreen from "./WelcomeScreen";

afterEach(cleanup);

function renderWelcome(onPick = vi.fn()) {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  render(
    <Provider store={store}>
      <WelcomeScreen onPick={onPick} />
    </Provider>,
  );
  return onPick;
}

describe("WelcomeScreen", () => {
  it("offers four suggestions as plain rows", () => {
    renderWelcome();
    const rows = within(screen.getByRole("list"));

    expect(rows.getByRole("button", { name: /Ask Sastra/ })).toBeTruthy();
    expect(rows.getByRole("button", { name: /Work with documents/ })).toBeTruthy();
    expect(rows.getByRole("button", { name: /Translate/ })).toBeTruthy();
    expect(rows.getByRole("button", { name: /Explore Cambodia/ })).toBeTruthy();
    // Rows, not cards: nothing competes with the composer for the first screenful.
    expect(screen.getAllByRole("button")).toHaveLength(4);
  });

  it("sends the selected suggestion to the composer", () => {
    const onPick = renderWelcome();
    const rows = within(screen.getByRole("list"));

    fireEvent.click(rows.getByRole("button", { name: /Work with documents/ }));
    expect(onPick).toHaveBeenLastCalledWith(
      "I want to work with a document. How can you help me read, summarize, or draft one?",
    );

    fireEvent.click(rows.getByRole("button", { name: /Translate/ }));
    expect(onPick).toHaveBeenCalledTimes(2);
  });
});
