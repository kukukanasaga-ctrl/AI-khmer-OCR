import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it } from "vitest";
import { setResponseLanguage } from "../features/chat/chatSlice";
import { makeStore } from "../store";
import WelcomeScreen from "./WelcomeScreen";

afterEach(cleanup);

function renderWelcome() {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  render(
    <Provider store={store}>
      <WelcomeScreen />
    </Provider>,
  );
}

describe("WelcomeScreen", () => {
  it("hides the suggested prompt rows", () => {
    renderWelcome();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText(/Ask in Khmer or English/)).toBeNull();
    expect(screen.queryByText("Type a question, attach a file, or pick a suggestion below.")).toBeNull();
  });

  it("opens the subscription dialog from the profile utility bar", () => {
    renderWelcome();
    fireEvent.click(screen.getByRole("button", { name: "Upgrade" }));

    expect(screen.getByRole("dialog", { name: "Subscription" })).toBeTruthy();
  });
});
