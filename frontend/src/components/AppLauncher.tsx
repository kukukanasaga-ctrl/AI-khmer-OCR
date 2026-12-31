import { memo, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  FolderOpen,
  GraduationCap,
  MessageCircle,
  MessageSquare,
  Newspaper,
  Settings,
} from "lucide-react";
import { navigate, useRoute } from "../lib/route";
import { cn } from "../lib/utils";
import { useTranslation } from "../i18n/useTranslation";
import { useStreamStop } from "../lib/streamControl";
import type { RootState } from "../store";
import { resetChat, setMessages, setSessionId } from "../features/chat/chatSlice";
import type { SavedConversation } from "../features/conversations/conversationsSlice";

const MENU_ITEM =
  "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-stone-700 transition-colors hover:bg-raised hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100 cursor-pointer";
const MENU_ITEM_ACTIVE =
  "bg-amber-500/10 text-amber-700 dark:bg-white/[0.07] dark:text-amber-300";

/** The 3×3 dot grid used as the app-launcher mark. */
function GridDotsIcon() {
  const dots = [5.5, 12, 18.5];
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true">
      {dots.map((y) =>
        dots.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" />),
      )}
    </svg>
  );
}

/**
 * Replaces the old sidebar: one grid button in each page header that opens a
 * dropdown with the apps (Chat, Documents, Learning, News, Settings) and recent
 * conversations. Every app is a single page route.
 */
export default memo(function AppLauncher({
  className,
  menuAlign = "left",
  plain = false,
}: {
  className?: string;
  /** Which edge of the button the dropdown aligns to. Use "right" in a top-right bar. */
  menuAlign?: "left" | "right";
  /** Bare icon button, for the clean top-right home navigation. */
  plain?: boolean;
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const route = useRoute();
  const stopStream = useStreamStop();
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const go = (to: Parameters<typeof navigate>[0]) => {
    navigate(to);
    setOpen(false);
  };

  const openConversation = (conv: SavedConversation) => {
    stopStream?.();
    dispatch(resetChat());
    if (conv.sessionId) dispatch(setSessionId(conv.sessionId));
    dispatch(setMessages(conv.messages));
    navigate({ name: "chat" });
    setOpen(false);
  };

  const items = [
    {
      key: "chat",
      to: { name: "chat" } as const,
      active: route.name === "chat" || route.name === "signin" || route.name === "signup",
      icon: MessageCircle,
      label: t.nav.newChat,
    },
    {
      key: "files",
      to: { name: "files" } as const,
      active: route.name === "files" || route.name === "edit",
      icon: FolderOpen,
      label: t.files.navMyFiles,
    },
    {
      key: "learn",
      to: { name: "learn" } as const,
      active: route.name === "learn",
      icon: GraduationCap,
      label: t.nav.learning,
    },
    {
      key: "news",
      to: { name: "news" } as const,
      active: route.name === "news",
      icon: Newspaper,
      label: t.nav.news,
      show: isAuthenticated && !isGuest,
    },
    {
      key: "settings",
      to: { name: "settings" } as const,
      active: route.name === "settings" || route.name === "subscription",
      icon: Settings,
      label: t.nav.settings,
    },
  ];
  const recent = conversations.slice(0, 5);

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t.nav.apps}
        title={t.nav.apps}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full text-stone-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-200 cursor-pointer",
          plain
            ? "border border-transparent bg-transparent hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-white/[0.08] dark:hover:text-zinc-50"
            : "border border-line bg-surface/70 shadow-xs hover:border-amber-500/40 hover:bg-raised hover:text-stone-900 dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]",
        )}
      >
        <GridDotsIcon />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.nav.apps}
          className={cn(
            "absolute top-full z-50 mt-2 max-h-[min(70vh,32rem)] w-64 overflow-y-auto scrollbar-thin rounded-2xl border border-line-strong bg-surface/95 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.35)] backdrop-blur-md dark:border-white/10",
            menuAlign === "right" ? "right-0" : "left-0",
          )}
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400 dark:text-zinc-500">
            {t.nav.apps}
          </p>
          {items
            .filter((item) => item.show !== false)
            .map(({ key, to, active, icon: Icon, label }) => (
              <button
                key={key}
                type="button"
                role="menuitem"
                onClick={() => go(to)}
                aria-current={active ? "page" : undefined}
                className={cn(MENU_ITEM, active && MENU_ITEM_ACTIVE)}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            ))}

          {recent.length > 0 && (
            <>
              <div className="my-1.5 border-t border-line dark:border-white/[0.07]" />
              <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400 dark:text-zinc-500">
                {t.nav.recent}
              </p>
              {recent.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  role="menuitem"
                  onClick={() => openConversation(conv)}
                  title={conv.title}
                  className={MENU_ITEM}
                >
                  <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate font-khmer">{conv.title}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
});
