import { memo } from "react";
import { MessageSquare, Share2, Download, Plus, Sparkles, ChevronRight } from "lucide-react";
import { toast } from "react-hot-toast";
import type { Message } from "../types/chat";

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
      <nav
        aria-label="Conversation breadcrumb"
        className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]"
      >
        <MessageSquare className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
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
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface/70 px-2.5 text-[12px] font-medium text-stone-600 transition-colors hover:border-amber-500/40 hover:text-amber-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:text-amber-300 cursor-pointer"
          title="Share conversation"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Share</span>
        </button>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface/70 px-2.5 text-[12px] font-medium text-stone-600 transition-colors hover:border-amber-500/40 hover:text-amber-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:text-amber-300 cursor-pointer"
          title="Export conversation"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Export</span>
        </button>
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
