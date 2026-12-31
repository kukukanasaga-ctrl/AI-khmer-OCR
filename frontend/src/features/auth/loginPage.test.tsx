import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeStore } from "../../store";
import { parseHash, routeToHash } from "../../lib/route";
import LoginPage from "./LoginPage";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("sastra_lang", "en");
  window.location.hash = "";
});
afterEach(cleanup);

function renderPage(mode: "signin" | "signup") {
  return render(
    <Provider store={makeStore()}>
      <LoginPage mode={mode} />
    </Provider>,
  );
}

describe("sign-up page", () => {
  it("has its own address, and so does signing in", () => {
    expect(parseHash("#/signup")).toEqual({ name: "signup" });
    expect(parseHash("#/signin")).toEqual({ name: "signin" });
    expect(routeToHash({ name: "signup" })).toBe("#/signup");
    expect(routeToHash({ name: "signin" })).toBe("#/signin");
    // Anything else still falls back to the chat.
    expect(parseHash("#/nope")).toEqual({ name: "chat" });
  });

  it("asks for a name and a confirmed password when creating an account", () => {
    renderPage("signup");
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByPlaceholderText("Enter your full name")).toBeTruthy();
    expect(screen.getByPlaceholderText("Confirm your password")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
  });

  it("shows only the sign-in fields when signing in", () => {
    renderPage("signin");
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Enter your full name")).toBeNull();
    expect(screen.queryByPlaceholderText("Confirm your password")).toBeNull();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("links between the two pages", () => {
    renderPage("signin");
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
    expect(window.location.hash).toBe("#/signup");

    cleanup();
    renderPage("signup");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(window.location.hash).toBe("#/signin");
  });
});
