import { memo, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  FolderOpen,
  GraduationCap,
  Newspaper,
  Settings,
  PanelLeftClose,
  X,
  Trash2,
  MessageSquare,
  Search,
  Pencil,
  Sun,
  Moon,
  LogOut,
  UserCheck,
  Palette,
  SlidersHorizontal,
  BadgeCheck,
  MessageCircle,
} from "lucide-react";
import { navigate, useRoute } from "../lib/route";

import { deleteConversation, renameConversation, type SavedConversation } from "../features/conversations/conversationsSlice";
import { resetChat, setSessionId, addMessage, type ChatState } from "../features/chat/chatSlice";
import { toggleTheme } from "../features/theme/themeSlice";
import { logout, setAuthModalOpen, setAuthMode } from "../features/auth/authSlice";
import { cn, conversationGroup } from "../lib/utils";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";
import LanguageDropdown from "./LanguageDropdown";
import { KhmerProfileAvatar } from "./KhmerProfileAvatar";
import type { SettingsTab } from "./settings/types";

interface SidebarProps {
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
  onToggleCollapse: () => void;
  onNewChat?: () => void;
  onOpenSettings?: (tab?: SettingsTab) => void;
  onOpenSearch?: () => void;
}

const NAV_ITEM =
  "group/nav relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-stone-600 transition-colors hover:bg-raised hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100 cursor-pointer text-left";

const NAV_ITEM_ACTIVE =
  "bg-amber-500/10 text-amber-700 dark:bg-white/[0.07] dark:text-amber-300 dark:shadow-[inset_0_0_0_1px_rgba(245,158,11,0.22)]";

const NAV_DOT = "ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.9)]";

export default memo(function Sidebar({
  open,
  collapsed,
  onClose,
  onToggleCollapse,
  onNewChat,
  onOpenSettings,
  onOpenSearch,
}: SidebarProps) {
  const { t, locale } = useTranslation();
  const dispatch = useDispatch();
  const route = useRoute();
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const visibleConversations = showAllHistory ? conversations : conversations.slice(0, 8);
  const accountRef = useRef<HTMLDivElement>(null);
  const now = new Date();

  const activeSessionId = useSelector((s: { chat: ChatState }) => s.chat.sessionId);
  const { user, isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const currentTheme = useSelector((s: RootState) => s.theme.current);

  useEffect(() => {
    if (!accountOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setAccountOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  const groupLabel = (group: string): string => {
    if (group === "today") return t.nav.today;
    if (group === "yesterday") return t.nav.yesterday;
    if (group === "week") return t.nav.previous7Days;
    if (group === "month") return t.nav.previous30Days;
    const [year, month] = group.split("-").map(Number);
    if (!year || !month) return "";
    try {
      return new Date(year, month - 1, 1).toLocaleDateString(locale, { month: "long", year: "numeric" });
    } catch {
      return group;
    }
  };
  const formatFullDate = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
    } catch {
      return iso.slice(0, 16).replace("T", " ");
    }
  };
  const formatRelative = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d`;
    return formatFullDate(iso).split(",")[0] || "";
  };
  const commitRename = (conv: SavedConversation) => {
    const trimmed = renameTitle.trim();
    setRenamingId(null);
    if (trimmed && trimmed !== conv.title) {
      dispatch(renameConversation({ id: conv.id, title: trimmed }));
    }
  };

  const handleSelectConversation = (conv: SavedConversation) => {
    dispatch(resetChat());
    if (conv.sessionId) dispatch(setSessionId(conv.sessionId));
    conv.messages.forEach((m) => dispatch(addMessage(m)));
    navigate({ name: "chat" });
    onClose();
  };

  const go = (to: Parameters<typeof navigate>[0]) => {
    navigate(to);
    onClose();
  };

  const openSettings = (tab: SettingsTab) => {
    setAccountOpen(false);
    onOpenSettings?.(tab);
    onClose();
  };

  const navItems = [
    {
      key: "chat",
      to: { name: "chat" } as const,
      active: route.name === "chat",
      icon: MessageCircle,
      label: "Chat",
      show: true,
    },
    {
      key: "files",
      to: { name: "files" } as const,
      active: route.name === "files",
      icon: FolderOpen,
      label: t.files.navMyFiles,
      show: true,
    },
    {
      key: "learn",
      to: { name: "learn" } as const,
      active: route.name === "learn",
      icon: GraduationCap,
      label: t.nav.learning,
      show: true,
    },
    {
      key: "news",
      to: { name: "news" } as const,
      active: route.name === "news",
      icon: Newspaper,
      label: t.nav.news,
      show: isAuthenticated && !isGuest,
    },
  ];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-full shrink-0 flex-col bg-panel select-none overflow-hidden md:relative",
          "border-r border-line dark:border-white/[0.07]",
          "transition-[width,transform,opacity] duration-300 ease-in-out motion-reduce:transition-none",
          collapsed
            ? "md:w-0 md:opacity-0 md:pointer-events-none md:border-r-0"
            : "md:w-64 md:opacity-100 md:pointer-events-auto",
          "w-64 max-w-[85vw]",
          open
            ? "translate-x-0 opacity-100 pointer-events-auto"
            : "-translate-x-full md:translate-x-0 opacity-0 md:opacity-100 pointer-events-none md:pointer-events-auto",
        )}
        aria-label="Sidebar"
      >
        <div className="flex h-full w-64 min-w-[16rem] max-w-[85vw] flex-col p-3 shrink-0 overflow-hidden">
          {/* ── Brand: lives here and nowhere else ── */}
          <div className="flex shrink-0 items-center justify-between pb-3 pt-0.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/25 to-amber-700/10 p-1 shadow-[0_0_18px_-4px_rgba(245,158,11,0.55)]">
                <img src="/images/khmer-assets/khmer-medallion-lotus-4.webp" alt="" className="h-full w-full object-contain" />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-heading text-[15px] font-bold leading-none text-amber-600 dark:text-amber-400">
                  Sastra AI
                </span>
                <span className="mt-1 truncate font-khmer text-[10.5px] leading-none text-stone-500 dark:text-zinc-400">
                  {t.common.tagline}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-raised hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 md:flex dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
                title={t.nav.collapseSidebar}
                aria-label={t.nav.collapseSidebar}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-stone-600 transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 md:hidden dark:border-white/10 dark:text-zinc-300"
                aria-label={t.nav.collapseSidebar}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* ── New chat + search ── */}
          <div className="flex shrink-0 flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                onNewChat?.();
                onClose();
              }}
              className="amber-cta flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all cursor-pointer active:scale-[0.99]"
            >
              + New conversation
            </button>
            <button
              type="button"
              onClick={() => onOpenSearch?.()}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface/70 px-3 py-2 text-[12.5px] text-stone-500 transition-colors hover:border-amber-500/40 hover:bg-raised hover:text-stone-800 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                {t.common.search}
              </span>
              <kbd className="rounded-md border border-line bg-panel px-1.5 py-0.5 font-mono text-[10px] text-stone-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* ── Destinations: every one of them is a route ── */}
          <nav className="mt-3 shrink-0 space-y-1" aria-label="Main">
            {navItems.filter((item) => item.show).map(({ key, to, active, icon: Icon, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => go(to)}
                aria-current={active ? "page" : undefined}
                className={cn(NAV_ITEM, active && NAV_ITEM_ACTIVE)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
                {active && <span className={NAV_DOT} aria-hidden="true" />}
              </button>
            ))}
          </nav>

          {/* ── History ── */}
          <section
            className="mt-3 flex min-h-0 flex-1 flex-col border-t border-line pt-3 dark:border-white/[0.07]"
            aria-labelledby="recent-heading"
          >
            <div className="mb-1 flex shrink-0 items-center justify-between px-3">
              <h2
                id="recent-heading"
                className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-stone-500 dark:text-zinc-500"
              >
                {t.nav.history}
              </h2>
              {conversations.length > 0 && (
                <span className="text-[11px] font-medium tabular-nums text-stone-500 dark:text-zinc-500">
                  {conversations.length}
                </span>
              )}
            </div>

            {conversations.length === 0 ? (
              <div className="mx-1 mt-1 flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-6 text-center dark:border-white/10">
                <MessageSquare className="h-5 w-5 text-stone-400 dark:text-zinc-500" aria-hidden="true" />
                <p className="font-khmer text-[12.5px] leading-relaxed text-stone-500 dark:text-zinc-400">
                  {t.nav.conversationsHint}
                </p>
              </div>
            ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto scrollbar-thin pr-1 pb-2">
                {visibleConversations.map((conv, index) => {
                  const isActive = route.name === "chat" && conv.sessionId === activeSessionId;
                  const group = conversationGroup(conv.updatedAt, now);
                  const startsGroup =
                    index === 0 || conversationGroup(visibleConversations[index - 1].updatedAt, now) !== group;
                  const isRenaming = renamingId === conv.id;
                  const isConfirming = confirmingId === conv.id;
                  return (
                    <li key={conv.id}>
                      {startsGroup && (
                        <p className="sticky top-0 z-[1] bg-panel px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-400 dark:text-zinc-500">
                          {groupLabel(group)}
                        </p>
                      )}
                      {isRenaming ? (
                        <div className="px-1 py-0.5">
                          <input
                            autoFocus
                            value={renameTitle}
                            onChange={(e) => setRenameTitle(e.target.value)}
                            onBlur={() => commitRename(conv)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") e.currentTarget.blur();
                              if (e.key === "Escape") setRenamingId(null);
                            }}
                            maxLength={120}
                            aria-label={`Rename conversation: ${conv.title}`}
                            className="w-full rounded-lg border border-amber-500/60 bg-surface px-2.5 py-1.5 font-khmer text-[13px] text-stone-900 focus:outline-none dark:text-zinc-100"
                          />
                        </div>
                      ) : isConfirming ? (
                        <div
                          className="flex items-center gap-1.5 rounded-lg bg-rose-500/10 py-1 pl-2.5 pr-1"
                          onKeyDown={(e) => e.key === "Escape" && setConfirmingId(null)}
                        >
                          <span
                            className="min-w-0 flex-1 truncate font-khmer text-[12px] font-medium text-rose-700 dark:text-rose-300"
                            title={conv.title}
                          >
                            {t.nav.deleteConversation}?
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmingId(null);
                              dispatch(deleteConversation(conv.id));
                            }}
                            className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-500 cursor-pointer"
                          >
                            {t.files.delete}
                          </button>
                          <button
                            type="button"
                            autoFocus
                            onClick={() => setConfirmingId(null)}
                            className="rounded-md px-2 py-1 text-[11px] font-medium text-stone-600 transition hover:bg-raised dark:text-zinc-300 cursor-pointer"
                          >
                            {t.files.cancel}
                          </button>
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "group/row flex items-center rounded-xl border border-transparent transition-colors",
                            isActive
                              ? "border-amber-500/25 bg-amber-500/[0.09] text-amber-800 shadow-sm dark:border-amber-500/20 dark:bg-amber-500/[0.08] dark:text-amber-300"
                              : "text-stone-600 hover:border-line hover:bg-raised/80 hover:text-stone-950 dark:text-zinc-400 dark:hover:border-white/[0.06] dark:hover:bg-white/[0.05] dark:hover:text-zinc-100",
                          )}
                        >
                          <button
                            type="button"
                            data-testid="conversation-entry"
                            onClick={() => handleSelectConversation(conv)}
                            aria-current={isActive ? "true" : undefined}
                            title={`${conv.title}\n${formatFullDate(conv.updatedAt)}`}
                            className="min-w-0 flex-1 cursor-pointer px-2.5 py-2 text-left focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500/60"
                          >
                            <span
                              className={cn(
                                "line-clamp-2 break-words font-khmer text-[12.5px] leading-[1.45]",
                                isActive ? "font-semibold" : "font-medium",
                              )}
                            >
                              {conv.title}
                            </span>
                            <span className="mt-0.5 block text-[10px] tabular-nums text-stone-400 dark:text-zinc-500">
                              {formatRelative(conv.updatedAt)}
                            </span>
                          </button>
                          <div className="mr-1 flex shrink-0 items-center md:hidden md:group-hover/row:flex md:group-focus-within/row:flex">
                            <button
                              type="button"
                              onClick={() => {
                                setRenameTitle(conv.title);
                                setRenamingId(conv.id);
                              }}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-surface hover:text-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-400 dark:hover:text-amber-400"
                              aria-label={`Rename conversation: ${conv.title}`}
                              title="Rename conversation"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(conv.id)}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-rose-500/10 hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 dark:text-zinc-400 dark:hover:text-rose-400"
                              title={t.nav.deleteConversation}
                              aria-label={`${t.nav.deleteConversation}: ${conv.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
                {conversations.length > 8 && (
                  <li className="px-1 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAllHistory((v) => !v)}
                      className="w-full rounded-lg px-3 py-1.5 text-center text-[11.5px] font-medium text-stone-500 transition-colors hover:bg-raised hover:text-amber-700 dark:text-zinc-400 dark:hover:text-amber-300 cursor-pointer"
                    >
                      {showAllHistory ? "Show less" : `Show ${conversations.length - 8} more`}
                    </button>
                  </li>
                )}
              </ul>
            )}
          </section>

          {/* ── Account cluster: account, theme, language and settings ── */}
          <div ref={accountRef} className="relative mt-2 shrink-0 border-t border-line pt-2 dark:border-white/[0.07]">
            {accountOpen && (
              <div className="absolute bottom-full left-0 right-0 z-50 mb-2 max-h-[calc(100dvh-5.5rem)] overflow-y-auto scrollbar-thin rounded-xl border border-line-strong bg-surface/95 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-md dark:border-white/10">
                {isAuthenticated && user && (
                  <div className="mb-1 flex items-center gap-2.5 border-b border-line px-2 py-2 dark:border-white/[0.07]">
                    <KhmerProfileAvatar
                      name={user.name}
                      avatar={user.avatar}
                      size="sm"
                      role={user.role as "admin" | "user"}
                      showCrown={user.role === "admin"}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-stone-900 dark:text-zinc-100">{user.name}</p>
                      <p className="truncate font-mono text-[11px] text-stone-500 dark:text-zinc-400">{user.email}</p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      setAccountOpen(false);
                      dispatch(setAuthMode("signup"));
                      dispatch(setAuthModalOpen(true));
                    } else {
                      openSettings("account");
                    }
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-zinc-200 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <UserCheck className="h-4 w-4 text-stone-500 dark:text-zinc-400" />
                  <span>{isGuest ? t.topbar.createAccount : t.topbar.profile}</span>
                </button>

                <button
                  type="button"
                  onClick={() => dispatch(toggleTheme())}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-zinc-200 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  {currentTheme === "dark" ? (
                    <Sun className="h-4 w-4 text-stone-500 dark:text-zinc-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-stone-500 dark:text-zinc-400" />
                  )}
                  <span>{currentTheme === "dark" ? t.topbar.lightBackground : t.topbar.darkBackground}</span>
                </button>

                <div className="px-2 py-1">
                  <LanguageDropdown inline className="w-full" />
                </div>

                <button
                  type="button"
                  onClick={() => openSettings("appearance")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-zinc-200 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <Palette className="h-4 w-4 text-stone-500 dark:text-zinc-400" />
                  <span>{t.settings.tabs.appearance}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openSettings("general")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-zinc-200 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4 text-stone-500 dark:text-zinc-400" />
                  <span>{t.nav.settings}</span>
                </button>

                {isAuthenticated && (
                  <div className="mt-1 border-t border-line pt-1 dark:border-white/[0.07]">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        dispatch(logout());
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t.topbar.signOut}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAccountOpen((o) => !o)}
                aria-expanded={accountOpen}
                aria-label={t.topbar.account}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface/60 px-2 py-1.5 text-left transition-colors hover:border-amber-500/40 hover:bg-raised dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:bg-white/[0.06] cursor-pointer"
              >
                {isAuthenticated && user ? (
                  <>
                    <KhmerProfileAvatar
                      name={user.name}
                      avatar={user.avatar}
                      size="sm"
                      role={user.role as "admin" | "user"}
                      showCrown={user.role === "admin"}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-stone-800 dark:text-zinc-100">
                          {user.name}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] text-stone-500 dark:text-zinc-400">
                        {user.role === "admin" ? (
                          "Administrator"
                        ) : isGuest ? (
                          "User"
                        ) : (
                          <>
                            <BadgeCheck className="h-3 w-3 shrink-0 text-amber-500" aria-hidden="true" />
                            <span className="truncate">Verified Member</span>
                          </>
                        )}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <Settings className="h-4 w-4 shrink-0 text-stone-500" />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-stone-700 dark:text-zinc-300">
                      {t.topbar.signIn}
                    </span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => openSettings("general")}
                title={t.nav.settings}
                aria-label={t.nav.settings}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface/60 text-stone-500 transition-colors hover:border-amber-500/40 hover:text-amber-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:text-amber-400 cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
});
