import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeedbackButtons } from "./MessageActions";

vi.mock("../../i18n/useTranslation", async () => {
  const { TRANSLATIONS } = await import("../../i18n/translations");
  return { useTranslation: () => ({ t: TRANSLATIONS.en, locale: "en" as const }) };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("reply feedback", () => {
  it("sends the rating to Coarena when the reply has a Coarena id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<FeedbackButtons messageId="m1" coarenaRequestId="chatcmpl-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Helpful response" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/feedback$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ request_id: "chatcmpl-1", rating: "up" });

    // Clicking the same button again takes the rating away.
    fireEvent.click(screen.getByRole("button", { name: "Helpful response" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ request_id: "chatcmpl-1", rating: null });
  });

  it("only saves locally when there is no Coarena reply id", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<FeedbackButtons messageId="m2" />);
    fireEvent.click(screen.getByRole("button", { name: "Not helpful response" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem("sastra-response-feedback:m2")).toBe("down");
  });
});
