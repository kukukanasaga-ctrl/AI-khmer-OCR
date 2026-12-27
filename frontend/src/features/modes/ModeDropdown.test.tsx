import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it } from "vitest";
import { makeStore } from "../../store";
import { setResponseLanguage } from "../chat/chatSlice";
import ModeDropdown from "./ModeDropdown";

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
});

function show(locale: "km" | "en", viewportWidth = 1024) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: viewportWidth });
  const store = makeStore();
  store.dispatch(setResponseLanguage(locale));
  render(<Provider store={store}><ModeDropdown /></Provider>);
  return store;
}

describe("ModeDropdown", () => {
  it("speaks the interface language, including its title and hint", () => {
    show("km");
    const trigger = screen.getByRole("button", { name: /របៀបសន្ទនា/ });
    expect(trigger.getAttribute("title")).toBe("ជ្រើសរើសរបៀបដែល Sastra AI ឆ្លើយ");
    fireEvent.click(trigger);
    expect(screen.getByRole("menu", { name: "របៀបសន្ទនា" })).toBeTruthy();
    expect(screen.queryByText("Conversation Mode")).toBeNull();
  });

  it("is a menu of modes you can use from the keyboard", () => {
    const store = show("en");
    const trigger = screen.getByRole("button", { name: "Conversation mode: Chat" });
    // ↓ on the button opens the menu on the chosen mode.
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("menu").parentElement).toBe(document.body);
    const chat = screen.getByRole("menuitemradio", { name: /Chat/ });
    expect(chat.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(chat);
    // ↓ moves to the next mode; Enter (a click) picks it and closes, back on the button.
    fireEvent.keyDown(chat, { key: "ArrowDown" });
    const translate = screen.getByRole("menuitemradio", { name: /Translate/ });
    expect(document.activeElement).toBe(translate);
    fireEvent.click(translate);
    expect(store.getState().modes.current).toBe("translate");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Conversation mode: Translate/ }));
    // Escape closes without changing the mode.
    fireEvent.click(screen.getByRole("button", { name: /Conversation mode/ }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(store.getState().modes.current).toBe("translate");
  });

  it("dismisses the picker from its mobile sheet backdrop and restores focus", () => {
    show("en", 375);
    const trigger = screen.getByRole("button", { name: "Conversation mode: Chat" });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: "Close mode picker" }));

    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
