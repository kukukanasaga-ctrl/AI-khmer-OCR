import { useState } from "react";
import { Check, Copy, RotateCcw, Share2, ThumbsDown, ThumbsUp } from "lucide-react";
import { API_BASE, authHeaders } from "../../config/api";
import { cn } from "../../lib/utils";

export function FeedbackButtons({ messageId, coarenaRequestId }: { messageId: string; coarenaRequestId?: string }) {
  const storageKey = `sastra-response-feedback:${messageId}`;
  const [feedback, setFeedback] = useState<"up" | "down" | null>(() => {
    try { const value = localStorage.getItem(storageKey); return value === "up" || value === "down" ? value : null; } catch { return null; }
  });
  const choose = (value: "up" | "down") => {
    const next = feedback === value ? null : value;
    setFeedback(next);
    try { if (next) localStorage.setItem(storageKey, next); else localStorage.removeItem(storageKey); } catch { /* storage unavailable */ }
    if (coarenaRequestId) {
      // Also send the rating to Coarena (null takes it away). Failures are ignored:
      // the local mark above still shows the user's choice.
      void fetch(`${API_BASE}/api/feedback`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ request_id: coarenaRequestId, rating: next }),
      }).catch(() => { /* offline or backend down */ });
    }
  };

  return (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        onClick={() => choose("up")}
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs transition-colors hover:bg-raised hover:text-stone-900 dark:hover:text-stone-100",
          feedback === "up" && "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
        )}
        aria-label="Helpful response"
        title={coarenaRequestId ? "Mark helpful" : "Mark helpful on this device"}
        aria-pressed={feedback === "up"}
      >
        <ThumbsUp
          className={cn("h-3 w-3", feedback === "up" && "fill-current")}
        />
      </button>
      <button
        type="button"
        onClick={() => choose("down")}
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs transition-colors hover:bg-raised hover:text-stone-900 dark:hover:text-stone-100",
          feedback === "down" && "text-destructive bg-destructive/10",
        )}
        aria-label="Not helpful response"
        title={coarenaRequestId ? "Mark unhelpful" : "Mark unhelpful on this device"}
        aria-pressed={feedback === "down"}
      >
        <ThumbsDown
          className={cn("h-3 w-3", feedback === "down" && "fill-current")}
        />
      </button>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        /* noop */
      }
      document.body.removeChild(ta);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex h-9 sm:h-7 min-w-9 sm:min-w-0 justify-center items-center gap-1 rounded-lg px-2 text-xs font-medium text-stone-600 dark:text-zinc-400 transition-colors hover:bg-raised hover:text-amber-700 dark:hover:text-amber-300"
      aria-label="Copy message"
      title="Copy"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-400" />
          <span className="hidden sm:inline text-emerald-400 font-medium">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span className="hidden sm:inline">Copy</span>
        </>
      )}
    </button>
  );
}

export function ShareResponseButton({ text }: { text: string }) {
  const share = async () => {
    if (!navigator.share) return;
    try { await navigator.share({ title: "Sastra AI response", text }); } catch { /* dismissed */ }
  };
  if (typeof navigator === "undefined" || !navigator.share) return null;
  return <button type="button" onClick={() => void share()} aria-label="Share response" title="Share response" className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-600 dark:text-zinc-400 hover:bg-raised hover:text-amber-700 dark:hover:text-amber-300"><Share2 className="h-3.5 w-3.5" /></button>;
}

/** A new answer to the same message, replacing this one (latest reply only). */
export function RegenerateButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 sm:h-7 min-w-9 sm:min-w-0 justify-center items-center gap-1 rounded-lg px-2 text-xs font-medium text-stone-600 dark:text-zinc-400 transition-colors hover:bg-raised hover:text-amber-700 dark:hover:text-amber-300"
      aria-label={label}
      title={label}
    >
      <RotateCcw className="h-3 w-3" />
      <span className="hidden sm:inline">Regenerate</span>
    </button>
  );
}
