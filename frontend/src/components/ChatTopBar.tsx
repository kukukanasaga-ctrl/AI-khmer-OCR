import { memo, useEffect, useRef, useState } from "react";
import { Share2, Download, Plus, ChevronRight, MoreHorizontal, PanelLeft } from "lucide-react";
import { toast } from "react-hot-toast";
import type { Message } from "../types/chat";
import AppLauncher from "./AppLauncher";
import ProfileAvatarButton from "./ProfileAvatarButton";
import { fmt } from "../lib/route";
import { useTranslation } from "../i18n/useTranslation";

function transcript(title: string, messages: Message[], you: string, assistant: string): string {
  const body = messages
    .map((m) => `${m.role === "user" ? you : assistant}:\n${m.content}`)
    .join("\n\n");
  return `# ${title}\n\n${body}\n`;
}

/** Header bar for an active conversation: breadcrumb, share/export and new chat. */
export default memo(function ChatTopBar({
  title,
  messages,
  onNewChat,
  sidebarCollapsed = false,
  onExpandSidebar,
}: {
  title: string;
  messages: Message[];
  onNewChat: () => void;
  /** Show the expand button on the left when the conversation sidebar is closed. */
  sidebarCollapsed?: boolean;
  onExpandSidebar?: () => void;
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
    <header className="relative z-20 flex shrink-0 items-center gap-2 bg-transparent px-3 py-3 sm:px-5">
      {sidebarCollapsed && onExpandSidebar && (
        <button
          type="button"
          onClick={onExpandSidebar}
          aria-label={t.nav.expandSidebar}
          title={t.nav.expandSidebar}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
        >
          <PanelLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
      <nav
        aria-label={t.a11y.breadcrumb}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]"
      >
        <span className="shrink-0 text-stone-500 dark:text-zinc-500">{t.chatBar.chat}</span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-zinc-600" aria-hidden="true" />
        <span className="truncate font-medium text-stone-800 dark:text-zinc-100">{title}</span>
      </nav>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
            title={t.a11y.moreActions}
            aria-label={t.a11y.moreActions}
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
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
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
          title={t.chatBar.newConversation}
          aria-label={t.chatBar.newConversation}
        >
          <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <AppLauncher menuAlign="right" plain />
        <ProfileAvatarButton className="ml-0.5" />
      </div>
    </header>
  );
});
