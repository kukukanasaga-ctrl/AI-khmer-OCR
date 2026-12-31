import { memo, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Check,
  CreditCard,
  FolderOpen,
  GraduationCap,
  History as HistoryIcon,
  Languages,
  MessageCircle,
  MessageSquare,
  MessageSquarePlus,
  Newspaper,
  Pencil,
  Pin,
  Plus,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import { navigate, useRoute } from "../lib/route";
import { cn } from "../lib/utils";
import { useTranslation } from "../i18n/useTranslation";
import { useStreamStop } from "../lib/streamControl";
import type { RootState } from "../store";
import { resetChat, setMessages, setSessionId } from "../features/chat/chatSlice";
import type { SavedConversation } from "../features/conversations/conversationsSlice";
import { setAuthModalOpen } from "../features/auth/authSlice";
import { setMode } from "../features/modes/modesSlice";
import { openDock } from "../features/ui/uiSlice";

type IconType = typeof FolderOpen;

type FavoriteId =
  | "account"
  | "chat"
  | "files"
  | "learn"
  | "news"
  | "settings"
  | "translate"
  | "create"
  | "history";

interface LauncherApp {
  id: string;
  label: string;
  icon: IconType;
  /** Tailwind gradient for the colorful circular icon tile. */
  color: string;
  active?: boolean;
  run: () => void;
}

const FAVORITE_IDS: readonly FavoriteId[] = [
  "account",
  "chat",
  "files",
  "learn",
  "news",
  "settings",
  "translate",
  "create",
  "history",
];
const HIDDEN_STORAGE_KEY = "sastra_launcher_hidden";

const isFavoriteId = (id: string): id is FavoriteId =>
  (FAVORITE_IDS as readonly string[]).includes(id);

function loadHiddenApps(): FavoriteId[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(HIDDEN_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is FavoriteId => typeof id === "string" && isFavoriteId(id));
  } catch {
    return [];
  }
}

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
 * The app launcher: a 9-dot trigger that opens a Google-style card with a
 * 3-column "Your favorites" grid, a secondary tools row, and recent chats.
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
  const { user, isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [hiddenApps, setHiddenApps] = useState<FavoriteId[]>(loadHiddenApps);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(hiddenApps));
    } catch {
      /* storage can be unavailable in private mode */
    }
  }, [hiddenApps]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
        setShowRecent(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setEditing(false);
        setShowRecent(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    setEditing(false);
    setShowRecent(false);
  };

  const toggleMenu = () => {
    if (open) {
      closeMenu();
    } else {
      setOpen(true);
    }
  };

  // Settings has its own page header and Back to Chat action, so the launcher is hidden there.
  if (route.name === "settings") return null;

  const openConversation = (conv: SavedConversation) => {
    closeMenu();
    stopStream?.();
    dispatch(resetChat());
    if (conv.sessionId) dispatch(setSessionId(conv.sessionId));
    dispatch(setMessages(conv.messages));
    navigate({ name: "chat" });
  };

  const toggleHidden = (id: FavoriteId) => {
    setHiddenApps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const canSeeNews = isAuthenticated && !isGuest;
  const initials =
    (user?.name || "")
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";

  const favoriteApps: LauncherApp[] = [
    {
      id: "account",
      label: t.nav.account,
      icon: User,
      color: "from-amber-300 to-orange-500",
      run: () => {
        closeMenu();
        if (!isAuthenticated || isGuest) {
          dispatch(setAuthModalOpen(true));
        } else {
          navigate({ name: "settings", tab: "account" });
        }
      },
    },
    {
      id: "chat",
      label: t.nav.newChat,
      icon: MessageCircle,
      color: "from-emerald-400 to-teal-600",
      active: route.name === "chat" || route.name === "signin" || route.name === "signup",
      run: () => {
        closeMenu();
        navigate({ name: "chat" });
      },
    },
    {
      id: "files",
      label: t.files.navMyFiles,
      icon: FolderOpen,
      color: "from-blue-400 to-indigo-600",
      active: route.name === "files" || route.name === "edit",
      run: () => {
        closeMenu();
        navigate({ name: "files" });
      },
    },
    {
      id: "learn",
      label: t.nav.learning,
      icon: GraduationCap,
      color: "from-violet-400 to-purple-600",
      active: route.name === "learn",
      run: () => {
        closeMenu();
        navigate({ name: "learn" });
      },
    },
    {
      id: "news",
      label: t.nav.news,
      icon: Newspaper,
      color: "from-rose-400 to-red-600",
      active: route.name === "news",
      run: () => {
        closeMenu();
        navigate({ name: "news" });
      },
    },
    {
      id: "settings",
      label: t.nav.settings,
      icon: Settings,
      color: "from-slate-400 to-slate-600",
      run: () => {
        closeMenu();
        navigate({ name: "settings" });
      },
    },
    {
      id: "translate",
      label: t.modes.translate.name,
      icon: Languages,
      color: "from-cyan-400 to-sky-600",
      run: () => {
        closeMenu();
        dispatch(setMode("translate"));
        navigate({ name: "chat" });
      },
    },
    {
      id: "create",
      label: t.files.create,
      icon: Sparkles,
      color: "from-fuchsia-400 to-pink-600",
      run: () => {
        closeMenu();
        dispatch(setMode("image"));
        navigate({ name: "chat" });
      },
    },
    {
      id: "history",
      label: t.nav.history,
      icon: HistoryIcon,
      color: "from-orange-400 to-amber-600",
      active: showRecent,
      run: () => setShowRecent((value) => !value),
    },
  ];

  const secondaryApps: LauncherApp[] = [
    {
      id: "new-chat",
      label: t.nav.startNewChat,
      icon: MessageSquarePlus,
      color: "from-amber-400 to-orange-500",
      run: () => {
        window.dispatchEvent(new CustomEvent("cambo-new-chat"));
        closeMenu();
      },
    },
    {
      id: "pins",
      label: t.dock.pins,
      icon: Pin,
      color: "from-rose-400 to-pink-600",
      run: () => {
        closeMenu();
        dispatch(openDock("pins"));
        navigate({ name: "chat" });
      },
    },
    {
      id: "subscription",
      label: t.nav.subscription,
      icon: CreditCard,
      color: "from-emerald-400 to-teal-600",
      run: () => {
        closeMenu();
        navigate({ name: "subscription" });
      },
    },
  ];

  const visibleFavorites = favoriteApps.filter((app) => {
    if (app.id === "news" && !canSeeNews) return false;
    if (!editing && isFavoriteId(app.id) && hiddenApps.includes(app.id)) return false;
    return true;
  });

  const recent = conversations.slice(0, 5);

  const renderTile = (app: LauncherApp, secondary = false) => {
    const Icon = app.icon;
    const favoriteId = isFavoriteId(app.id) ? app.id : null;
    const hidden = editing && !!favoriteId && hiddenApps.includes(favoriteId);
    const active = !!app.active;

    return (
      <button
        key={app.id}
        type="button"
        role="menuitem"
        aria-label={app.label}
        aria-current={active ? "page" : undefined}
        aria-pressed={editing && favoriteId ? !hidden : undefined}
        title={app.label}
        onClick={() => {
          if (editing && favoriteId) {
            toggleHidden(favoriteId);
            return;
          }
          app.run();
        }}
        className={cn(
          "group relative flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 transition-all duration-200 hover:scale-[1.03] hover:bg-black/[0.05] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:hover:bg-white/[0.07] cursor-pointer",
          active && "bg-black/[0.04] dark:bg-white/[0.05]",
          hidden && "opacity-45",
        )}
      >
        {editing && favoriteId && (
          <span
            className={cn(
              "absolute right-1 top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full shadow-sm",
              hidden
                ? "border border-stone-300 bg-white text-stone-500 dark:border-white/20 dark:bg-zinc-800 dark:text-zinc-300"
                : "bg-amber-500 text-white",
            )}
          >
            {hidden ? (
              <Plus className="h-2.5 w-2.5" aria-hidden="true" />
            ) : (
              <Check className="h-2.5 w-2.5" aria-hidden="true" />
            )}
          </span>
        )}

        {app.id === "account" ? (
          <span
            className={cn(
              "flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br text-[13px] font-bold text-white shadow-sm transition-transform duration-200 group-hover:scale-105",
              app.color,
            )}
          >
            {user?.avatar ? (
              <img src={user.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true">{initials}</span>
            )}
          </span>
        ) : (
          <span
            className={cn(
              "flex items-center justify-center rounded-full bg-gradient-to-br text-white shadow-sm transition-transform duration-200 group-hover:scale-105",
              secondary ? "h-11 w-11" : "h-12 w-12",
              app.color,
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <span
          className={cn(
            "w-full truncate text-center font-medium leading-tight",
            secondary
              ? "text-[11px] text-stone-600 dark:text-zinc-300"
              : "text-[11.5px] text-stone-700 dark:text-zinc-200",
          )}
        >
          {app.label}
        </span>
      </button>
    );
  };

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        onClick={toggleMenu}
        aria-label={t.nav.apps}
        title={t.nav.apps}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full transition-[background-color,color,box-shadow,scale] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
          open
            ? "scale-95 bg-stone-200/80 text-stone-900 shadow-none dark:bg-white/[0.14] dark:text-white"
            : plain
              ? "border border-transparent bg-transparent text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-200 dark:hover:bg-white/[0.08] dark:hover:text-zinc-50"
              : "border border-line bg-surface/70 text-stone-600 shadow-xs hover:border-amber-500/40 hover:bg-raised hover:text-stone-900 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/[0.1]",
        )}
      >
        <GridDotsIcon />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.nav.apps}
          className={cn(
            "absolute top-full z-50 mt-2 max-h-[480px] w-[min(356px,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain scrollbar-thin rounded-[28px] border border-black/[0.06] bg-[#F0F4F9] p-3 shadow-[0_10px_36px_rgba(60,64,67,0.20),0_2px_6px_rgba(60,64,67,0.12)] animate-fade-in dark:border-white/10 dark:bg-[#1F2023]",
            menuAlign === "right" ? "right-0" : "left-0",
          )}
        >
          {/* Favorites card */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_1px_2px_rgba(60,64,67,0.08)] dark:bg-[#28292C]">
            <div className="mb-2 flex items-center justify-between px-0.5">
              <h2 className="text-[13px] font-medium text-stone-700 dark:text-zinc-200">
                {t.nav.favorites}
              </h2>
              <button
                type="button"
                onClick={() => setEditing((value) => !value)}
                aria-pressed={editing}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
                  editing
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-200"
                    : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.09]",
                )}
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                {t.nav.edit}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {visibleFavorites.map((app) => renderTile(app))}
            </div>
          </section>

          {/* Secondary tools row */}
          <div className="px-4 pb-1 pt-3">
            <p className="mb-1 text-[11px] font-medium text-stone-500 dark:text-zinc-400">
              {t.nav.tools}
            </p>
            <div className="grid grid-cols-3 gap-4">
              {secondaryApps.map((app) => renderTile(app, true))}
            </div>
          </div>

          {/* Recent chats (shown when History is selected) */}
          {showRecent && (
            <div className="mt-2 border-t border-black/[0.08] px-4 pb-1 pt-3 dark:border-white/10">
              <p className="mb-1.5 text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                {t.nav.recent}
              </p>
              {recent.length === 0 ? (
                <p className="px-1.5 py-2 text-[12px] text-stone-500 dark:text-zinc-400">
                  {t.nav.noPastConversations}
                </p>
              ) : (
                <div className="space-y-0.5">
                  {recent.map((conv) => (
                    <button
                      key={conv.id}
                      type="button"
                      role="menuitem"
                      onClick={() => openConversation(conv)}
                      title={conv.title}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-[12.5px] font-medium text-stone-700 transition-colors hover:bg-black/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-200 dark:hover:bg-white/[0.07] cursor-pointer"
                    >
                      <MessageSquare
                        className="h-4 w-4 shrink-0 text-stone-400 dark:text-zinc-500"
                        aria-hidden="true"
                      />
                      <span className="truncate font-khmer">{conv.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
