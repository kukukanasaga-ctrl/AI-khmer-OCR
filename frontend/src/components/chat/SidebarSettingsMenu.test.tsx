import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeStore } from "../../store";
import { setResponseLanguage } from "../../features/chat/chatSlice";
import SidebarSettingsMenu from "./SidebarSettingsMenu";

function setup() {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  render(
    <Provider store={store}>
      <SidebarSettingsMenu />
    </Provider>,
  );
  return store;
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
});

afterEach(cleanup);

describe("SidebarSettingsMenu", () => {
  it("toggles the floating menu from the Settings button", () => {
    setup();

    const trigger = screen.getByRole("button", { name: "Settings" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.className).toContain("dark:bg-white/10");
    expect(trigger.className).toContain("rounded-full");
    expect(screen.getByRole("menu", { name: "Settings" })).toBeTruthy();

    fireEvent.click(trigger);
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();
  });

  it("lists the Google-style sections and routes each one into Settings", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    expect(screen.getByRole("menuitem", { name: "Chat history" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Personalization" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Connected apps" })).toBeTruthy();
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /shared public links/i })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /watermarking/i })).toBeNull();

    fireEvent.click(screen.getByRole("menuitem", { name: "Chat history" }));
    expect(window.location.hash).toBe("#/settings/privacy");
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Personalization" }));
    expect(window.location.hash).toBe("#/settings/personalization");

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Connected apps" }));
    expect(window.location.hash).toBe("#/settings/connected-apps");

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "All settings" }));
    expect(window.location.hash).toBe("#/settings");
  });

  it("closes on outside click and Escape", () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Settings" });

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();

    fireEvent.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();

    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
