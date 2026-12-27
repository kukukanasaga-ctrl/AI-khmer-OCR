import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ModelSelector from "./ModelSelector";
import { fetchModels, GEMINI_MODEL, selectModel } from "../features/provider/providerSlice";
import { makeStore } from "../store";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("ModelSelector", () => {
  it("shows the configured Gemini model and replaces a stale non-Gemini selection", () => {
    const store = makeStore();
    store.dispatch(selectModel({
      id: "gpt-5.6",
      provider: "openai",
      model: "gpt-5.6",
      name: "GPT-5.6",
      type: "cloud",
    }));
    const configuredModel = {
      ...GEMINI_MODEL,
      model: "gemini-2.5-flash",
      name: "Google Gemini 2.5 Flash",
      status: "online",
    };
    store.dispatch(fetchModels.fulfilled([configuredModel], "test-request"));

    render(
      <Provider store={store}>
        <ModelSelector />
      </Provider>,
    );

    const modelButton = screen.getByRole("button", { name: "Model: Google Gemini 2.5 Flash" });
    expect(modelButton.textContent).toBe("");
    expect(modelButton.querySelector("svg.lucide-plus")).toBeTruthy();
    fireEvent.click(modelButton);
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(1);
    expect(screen.queryByText("GPT-5.6")).toBeNull();
    expect(store.getState().provider.currentModel).toBe("gemini-2.5-flash");
  });
});
