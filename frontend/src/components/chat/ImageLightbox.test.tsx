import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageLightbox } from "./ImageLightbox";

// The lightbox reads its labels from the locale dictionary; pin it to English for the assertions.
vi.mock("../../i18n/useTranslation", async () => {
  const { TRANSLATIONS } = await import("../../i18n/translations");
  return { useTranslation: () => ({ t: TRANSLATIONS.en, locale: "en" as const }) };
});

afterEach(cleanup);

describe("image lightbox", () => {
  it("renders at document level above app stacking contexts", () => {
    render(
      <ImageLightbox
        lightbox={{ images: ["data:image/png;base64,abc"], index: 0 }}
        setLightbox={vi.fn()}
      />,
    );

    const overlay = screen.getByTestId("image-lightbox");
    expect(overlay.parentElement).toBe(document.body);
    expect(screen.getByRole("img", { name: "Preview 1" })).toBeTruthy();
  });
});
