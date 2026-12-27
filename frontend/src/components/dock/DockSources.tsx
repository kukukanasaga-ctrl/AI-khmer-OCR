import { useEffect, useRef } from "react";
import { BookOpen } from "lucide-react";
import type { Message } from "../../types/chat";
import { cn } from "../../lib/utils";
import { fmt } from "../../lib/route";
import { useTranslation } from "../../i18n/useTranslation";

/**
 * The Sources tab of the dock: the passages an answer was grounded in. Opened from a citation
 * chip under an answer, which also says which passage to reveal.
 */
export default function DockSources({
  messages,
  focusMessage,
  focusCitation,
}: {
  messages: Message[];
  focusMessage: number | null;
  focusCitation: number | null;
}) {
  const { t } = useTranslation();
  const focusedRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    focusedRef.current?.scrollIntoView({ block: "nearest" });
  }, [focusMessage, focusCitation]);

  // The message the chip came from, or the latest answer that has citations.
  const target =
    (focusMessage !== null ? messages[focusMessage] : undefined) ??
    [...messages].reverse().find((m) => m.role === "assistant" && m.citations?.length);
  const citations = target?.citations ?? [];

  if (citations.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-stone-500 dark:text-stone-400">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface">
          <BookOpen className="h-5 w-5" />
        </div>
        <p className="text-[13px]">{t.dock.noSources}</p>
        <p className="text-[12px]">{t.dock.noSourcesHint}</p>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
      <p className="mb-2 text-[11px] text-stone-500 dark:text-stone-400">
        {fmt(t.dock.passages, { n: citations.length })}
      </p>
      <ol className="space-y-2">
        {citations.map((c, i) => {
          const focused = focusMessage !== null && focusCitation === i;
          return (
            <li
              key={c.chunk_id ?? i}
              ref={focused ? focusedRef : undefined}
              className={cn(
                "rounded-xl border p-3 transition-colors",
                focused ? "border-gold/60 bg-gold/5" : "border-line bg-surface",
              )}
            >
              <div className="mb-1 flex items-baseline gap-2">
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-amber-700 dark:text-gold">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 break-words text-[12px] font-medium text-stone-800 dark:text-stone-200">
                  {c.source}
                </span>
              </div>
              <p className="text-[12px] leading-relaxed text-stone-600 dark:text-stone-300">{c.snippet}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
