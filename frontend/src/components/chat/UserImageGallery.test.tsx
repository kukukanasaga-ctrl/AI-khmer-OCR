import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserImageGallery } from "./UserImageGallery";

afterEach(cleanup);

describe("single uploaded image preview", () => {
  it("keeps the image contained in a compact preview and opens it on click", () => {
    const onOpen = vi.fn();
    const { container } = render(
      <UserImageGallery images={["data:image/png;base64,abc"]} onOpen={onOpen} />,
    );

    expect(container.querySelector("img")?.className).toContain("object-contain");
    const preview = screen.getByRole("button", { name: "Open uploaded image in full-screen preview" });
    expect(preview.className).toContain("max-w-[min(72vw,28rem)]");
    fireEvent.click(preview);
    expect(onOpen).toHaveBeenCalledWith(0);
  });
});
