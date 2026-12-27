import { Maximize2 } from "lucide-react";
import { cn } from "../../lib/utils";

/** Responsive previews for images attached to a chat message. */
export function UserImageGallery({
  images,
  onOpen,
}: {
  images: string[];
  onOpen: (index: number) => void;
}) {
  const count = images.length;

  if (count === 1) {
    return (
      <div className="w-fit max-w-full">
        <button
          type="button"
          onClick={() => onOpen(0)}
          aria-label="Open uploaded image in full-screen preview"
          title="Open image"
          className="group/single relative block max-h-[240px] max-w-[min(72vw,28rem)] overflow-hidden rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <img
            src={images[0]}
            alt="Uploaded attachment"
            className="block max-h-[232px] w-auto max-w-full rounded-xl object-contain transition-transform duration-300 group-hover/single:scale-[1.02]"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover/single:opacity-100 group-focus-visible/single:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-xs font-semibold text-white shadow backdrop-blur">
              <Maximize2 className="h-3.5 w-3.5" />
              <span>View full size</span>
            </span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid gap-2 overflow-hidden rounded-2xl",
        count === 2 && "grid-cols-2 max-w-md",
        count === 3 && "grid-cols-3 max-w-lg",
        count >= 4 && "grid-cols-2 sm:grid-cols-2 max-w-md",
      )}
    >
      {images.map((src, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => onOpen(idx)}
          className="group/multi relative aspect-square overflow-hidden rounded-xl border border-white/25 bg-black/20 shadow-sm transition-all hover:scale-[1.03] hover:border-white/40 focus:outline-none"
        >
          <img
            src={src}
            alt={`Attachment ${idx + 1}`}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover/multi:opacity-100">
            <Maximize2 className="h-4 w-4 text-white drop-shadow" />
          </div>
          <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 py-0.5 text-[9px] font-mono font-medium text-white/90">
            #{idx + 1}
          </span>
        </button>
      ))}
    </div>
  );
}
