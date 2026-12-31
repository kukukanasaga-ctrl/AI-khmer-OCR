import { memo, useEffect, useRef, useState } from "react";
import { Share2, Download, MoreHorizontal } from "lucide-react";
import { toast } from "react-hot-toast";
import type { Message } from "../types/chat";
import { SidebarToggle } from "./SidebarToggle";
import { fmt } from "../lib/route";
import { useTranslation } from "../i18n/useTranslation";

function transcript(title: string, messages: Message[], you: string, assistant: string): string {
  const body = messages
    .map((m) => `${m.role === "user" ? you : assistant}:\n${m.content}`)
    .join("\n\n");
  return `# ${title}\n\n${body}\n`;
}

/**
 * Controls for an active conversation. There is no bar: the row is transparent and sticks to the
 * top of the transcript, so only the sidebar control and the share/export menu float over it.
 */
export default memo(function ChatTopBar({
  title,
  messages,
}: {
  title: string;
  messages: Message[];
}) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);
  const handleShare = async () => {
    const text = transcript(title, messages, t.chatBar.you, t.chatBar.assistant);
    try {
      if (navigator.share) {
        await navigator.share({ title: fmt(t.chatBar.conversationTitle, { title }), text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success(t.chatBar.copied);
    } catch {
      /* dismissed or clipboard blocked */
    }
  };

  const handleExport = () => {
    try {
      const blob = new Blob([transcript(title, messages, t.chatBar.you, t.chatBar.assistant)], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 60) || "sastra-chat"}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(t.chatBar.exported);
    } catch {
      toast.error(t.chatBar.exportFailed);
    }
  };

  return (
    <div className="pointer-events-none sticky top-0 z-20 -mx-3 flex items-center justify-end gap-2 px-3 py-1.5 sm:-mx-6 sm:px-6">
      <SidebarToggle className="pointer-events-auto mr-auto h-8 w-8 rounded-lg border-transparent bg-transparent shadow-none hover:bg-raised" />

      <div className="pointer-events-auto relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-raised hover:text-amber-700 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-amber-300 cursor-pointer"
          title={t.a11y.moreActions}
          aria-label={t.a11y.moreActions}
          aria-expanded={menuOpen}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-full z-30 mt-1.5 w-40 rounded-xl border border-line-strong bg-surface/95 p-1.5 shadow-xl backdrop-blur-md dark:border-white/10">
            <button
              type="button"
              onClick={() => { setMenuOpen(false); void handleShare(); }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-stone-700 transition-colors hover:bg-raised hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-300 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.chatBar.share}
            </button>
            <button
              type="button"
              onClick={() => { setMenuOpen(false); handleExport(); }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-stone-700 transition-colors hover:bg-raised hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-300 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t.chatBar.export}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
