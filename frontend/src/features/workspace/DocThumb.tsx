import { useEffect, useRef, useState } from "react";
import { FileImage, FileText } from "lucide-react";
import { API_BASE, authHeaders } from "../../config/api";
import { cn } from "../../lib/utils";
import type { WorkspaceFile } from "./types";

/* ───────────────────────── Thumbnails ───────────────────────── */

const thumbCache = new Map<string, string | null>();
const thumbPending = new Map<string, Promise<string | null>>();

const DOCUMENT_MIME = "application/vnd.sastra.document";

/** Short file-type label for the thumbnail badge. */
export function fileTypeLabel(mime: string): string {
  if (mime === "application/pdf") return "PDF";
  if (mime === "image/png") return "PNG";
  if (mime === "image/jpeg") return "JPG";
  if (mime === "image/webp") return "WEBP";
  if (mime === DOCUMENT_MIME) return "DOC";
  return "FILE";
}

/** Render the first PDF page to a small WebP data URL with pdf.js (loaded on demand). */
async function renderPdfThumbnail(fileId: string): Promise<string | null> {
  const res = await fetch(`${API_BASE}/api/workspace/files/${fileId}/original`, { headers: authHeaders() });
  if (!res.ok) return null;
  const bytes = await res.arrayBuffer();
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2, 320 / (base.width || 1)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/webp", 0.82);
  } finally {
    await task.destroy();
  }
}

function loadThumb(file: WorkspaceFile): Promise<string | null> {
  const cached = thumbCache.get(file.id);
  if (cached !== undefined) return Promise.resolve(cached);
  const pending = thumbPending.get(file.id);
  if (pending) return pending;
  if (file.has_original === false) return Promise.resolve(null); // written here: no scan to show
  const job = (file.mime_type === "application/pdf"
    ? renderPdfThumbnail(file.id)
    : fetch(`${API_BASE}/api/workspace/files/${file.id}/thumbnail`, { headers: authHeaders() })
        .then((r) => (r.ok ? r.blob() : null))
        .then((blob) => (blob ? URL.createObjectURL(blob) : null))
  )
    .catch(() => null)
    .then((url) => {
      thumbCache.set(file.id, url);
      thumbPending.delete(file.id);
      return url;
    });
  thumbPending.set(file.id, job);
  return job;
}

/** The document's own preview (first page, or the picture itself), loaded when it scrolls near. */
export function Thumb({ file, className, fit = "contain" }: { file: WorkspaceFile; className?: string; fit?: "contain" | "cover" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null | undefined>(() => thumbCache.get(file.id));

  useEffect(() => {
    if (url !== undefined || !ref.current) return;
    let cancelled = false;
    const load = () => loadThumb(file).then((u) => !cancelled && setUrl(u));
    if (typeof IntersectionObserver === "undefined") {
      void load();
      return () => {
        cancelled = true;
      };
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        void load();
      },
      { rootMargin: "200px" },
    );
    io.observe(ref.current);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [file, url]);

  const Icon = file.mime_type === "application/pdf" ? FileText : FileImage;
  return (
    <div ref={ref} className={cn("relative flex items-center justify-center overflow-hidden bg-basalt", className)}>
      {url ? (
        <img
          src={url}
          alt=""
          className={cn("h-full w-full", fit === "cover" ? "object-cover object-top" : "object-contain")}
          draggable={false}
          onError={() => setUrl(null)}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 text-stone-600 dark:text-[#A3AA9E]">
          <Icon className="h-7 w-7" aria-hidden="true" />
          <span className="text-[9px] font-semibold uppercase tracking-[0.12em]">{fileTypeLabel(file.mime_type)}</span>
        </div>
      )}
    </div>
  );
}
