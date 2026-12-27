import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Pin, Trash2, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { removePin } from "../../features/pin/pinSlice";
import { cn, formatTime } from "../../lib/utils";
import type { RootState } from "../../store";
import { useTranslation } from "../../i18n/useTranslation";
import { toast } from "react-hot-toast";
import { MarkdownContent } from "../chat/MarkdownContent";

/** The Pins tab of the dock: messages kept from this account, newest first. */
export default function DockPins() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const pinned = useSelector((s: RootState) => s.pin.pinned);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (pinned.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-stone-500 dark:text-stone-400">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface">
          <Pin className="h-5 w-5" />
        </div>
        <p className="text-[13px]">{t.bookmarksModal.noPins}</p>
        <p className="text-[12px]">{t.dock.noPinsHint}</p>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3 scrollbar-thin">
      {pinned.map((m) => {
        const isOpen = !!expanded[m.timestamp];
        const isLong = m.content.length > 260 || m.content.split("\n").length > 5;
        const isCopied = copiedId === m.timestamp;
        return (
          <article key={m.timestamp} className="rounded-xl border border-line bg-surface p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="rounded-md border border-line px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:text-stone-300">
                {m.role === "user" ? "You" : "Sastra AI"}
              </span>
              <span className="text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                {formatTime(m.timestamp)}
              </span>
            </div>
            <div
              className={cn(
                "overflow-hidden text-[13px] leading-relaxed text-stone-800 dark:text-stone-200 [&_p]:my-1.5 [&_pre]:my-2 [&_pre]:text-xs [&_ul]:my-1.5",
                !isOpen && isLong && "max-h-36 [mask-image:linear-gradient(to_bottom,black_70%,transparent_100%)]",
              )}
            >
              <MarkdownContent content={m.content} />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2">
              {isLong ? (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => ({ ...prev, [m.timestamp]: !isOpen }))}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-stone-600 transition-colors hover:bg-raised dark:text-stone-300 cursor-pointer"
                >
                  {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  {isOpen ? "Show less" : "Show more"}
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(m.content);
                    setCopiedId(m.timestamp);
                    window.setTimeout(() => setCopiedId((curr) => (curr === m.timestamp ? null : curr)), 1500);
                    toast.success(t.common.copied);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:bg-raised dark:text-stone-300 cursor-pointer"
                >
                  {isCopied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {t.common.copy}
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(removePin(m.timestamp))}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2 py-1 text-[11px] font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                  aria-label={`${t.common.delete}: ${m.content.slice(0, 40)}`}
                >
                  <Trash2 className="h-3 w-3" />
                  {t.common.delete}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
