import { cleanup, render, screen } from "@testing-library/react";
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
    for (const label of ["Ask Sastra", "Work with documents", "Translate", "Explore Cambodia"]) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });
});
