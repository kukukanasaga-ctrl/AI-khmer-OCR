import { memo, useEffect, useRef, useState } from "react";
import { Share2, Download, Plus, Sparkles, ChevronRight, MoreHorizontal } from "lucide-react";
import { toast } from "react-hot-toast";
import type { Message } from "../types/chat";
import { SidebarToggle } from "./SidebarToggle";

function transcript(title: string, messages: Message[]): string {
  const body = messages
    .map((m) => `${m.role === "user" ? "You" : "Sastra AI"}:\n${m.content}`)
    .join("\n\n");
  return `# ${title}\n\n${body}\n`;
}

/** Header bar for an active conversation: breadcrumb, model badge, share/export and new chat. */
export default memo(function ChatTopBar({
  title,
  modelName,
  messages,
  onNewChat,
}: {
  title: string;
  modelName?: string;
  messages: Message[];
  onNewChat: () => void;
}) {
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
    const text = transcript(title, messages);
    try {
      if (navigator.share) {
        await navigator.share({ title: `Sastra AI — ${title}`, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success("Conversation copied to clipboard");
    } catch {
      /* dismissed or clipboard blocked */
    }
  };

  const handleExport = () => {
    try {
      const blob = new Blob([transcript(title, messages)], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 60) || "sastra-chat"}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Conversation exported");
    } catch {
      toast.error("Could not export this conversation");
    }
  };

  return (
    <header className="relative z-20 flex shrink-0 items-center gap-2 border-b border-line bg-basalt/80 px-3 py-2.5 backdrop-blur-md sm:px-5 dark:border-white/[0.07]">
      <SidebarToggle className="h-8 w-8 rounded-lg border-transparent bg-transparent shadow-none hover:bg-raised" />
      <nav
        aria-label="Conversation breadcrumb"
        className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]"
      >
        <span className="shrink-0 text-stone-500 dark:text-zinc-500">Chat</span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-zinc-600" aria-hidden="true" />
        <span className="truncate font-medium text-stone-800 dark:text-zinc-100">{title}</span>
      </nav>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {modelName && (
          <span className="hidden items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 md:inline-flex" title={modelName} aria-label={`Model: ${modelName}`}>
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span className="max-w-[9rem] truncate">{modelName}</span>
          </span>
        )}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface/70 px-2.5 text-[12px] font-medium text-stone-600 transition-colors hover:border-amber-500/40 hover:text-amber-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:text-amber-300 cursor-pointer"
            title="More actions"
            aria-label="More actions"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-40 rounded-xl border border-line-strong bg-surface/95 p-1.5 shadow-xl backdrop-blur-md dark:border-white/10">
              <button
                type="button"
                onClick={() => { setMenuOpen(false); void handleShare(); }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-stone-700 transition-colors hover:bg-raised hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-300 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share
              </button>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); handleExport(); }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-stone-700 transition-colors hover:bg-raised hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-300 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface/70 px-2.5 text-[12px] font-medium text-stone-600 transition-colors hover:border-amber-500/40 hover:text-amber-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:text-amber-300 cursor-pointer"
          title="New chat"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden md:inline">New conversation</span>
        </button>
      </div>
    </header>
  );
});
