import { memo, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  FolderOpen,
  GraduationCap,
  Newspaper,
  Settings,
  PanelLeftClose,
  Plus,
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
  Pin,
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
}

const NAV_ITEM =
  "group/nav relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-stone-700 transition-colors hover:bg-raised hover:text-stone-950 dark:text-stone-300 dark:hover:text-stone-100 cursor-pointer text-left";

const NAV_ITEM_ACTIVE = "bg-raised text-amber-800 dark:text-gold before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-5 before:w-0.5 before:rounded-full before:bg-amber-700 dark:before:bg-gold";



export default memo(function Sidebar({
  open,
  collapsed,
  onClose,
  onToggleCollapse,
  onNewChat,
  onOpenSettings,
}: SidebarProps) {
  const { t, locale } = useTranslation();
  const dispatch = useDispatch();
  const route = useRoute();
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const [conversationSearch, setConversationSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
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
  const visibleConversations = conversations.filter((conversation) =>
    conversation.title.toLocaleLowerCase().includes(conversationSearch.toLocaleLowerCase()),
  );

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
          "transition-[width,transform,opacity] duration-300 ease-in-out motion-reduce:transition-none",
          collapsed
            ? "md:w-0 md:opacity-0 md:pointer-events-none md:border-r-0"
            : "md:w-64 md:opacity-100 md:pointer-events-auto md:border-r md:border-line",
          "w-64 max-w-[85vw]",
          open
            ? "translate-x-0 opacity-100 pointer-events-auto border-r border-line"
            : "-translate-x-full md:translate-x-0 opacity-0 md:opacity-100 pointer-events-none md:pointer-events-auto border-r-0 md:border-r md:border-line",
        )}
        aria-label="Sidebar"
      >
        <div className="flex h-full w-64 min-w-[16rem] max-w-[85vw] flex-col p-3 shrink-0 overflow-hidden">
          {/* ── Brand: lives here and nowhere else ── */}
          <div className="flex shrink-0 items-center justify-between pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-700/20">
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-800 dark:text-gold" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z" />
                  <path d="M12 6c-2.2 0-4 1.8-4 4 0 3 4 8 4 8s4-5 4-8c0-2.2-1.8-4-4-4z" />
                </svg>
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-heading text-[15px] font-bold leading-none text-amber-700 dark:text-gold">
                  Sastra AI
                </span>
                <span className="mt-1 truncate font-khmer text-[11px] leading-none text-stone-500 dark:text-stone-400">
                  {t.common.tagline}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-stone-600 transition-colors hover:bg-raised md:hidden dark:text-stone-300 cursor-pointer"
              aria-label={t.nav.collapseSidebar}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* ── New chat + search ── */}
          <div className="flex shrink-0 flex-col gap-1.5">
            <button
              type="button"
              onClick={() => {
                onNewChat?.();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-700 px-2.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-amber-800 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-white" />
              New conversation
            </button>
            <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] text-stone-600 dark:text-stone-400">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                type="text"
                placeholder="Search"
                className="flex-1 bg-transparent text-[13px] text-stone-900 outline-none placeholder:text-stone-500 dark:text-stone-100"
              />
              <span className="text-[11px] text-stone-500 dark:text-stone-400">⌘K</span>
            </div>
          </div>

          {/* ── Destinations: every one of them is a route ── */}
          <nav className="mt-3 shrink-0 space-y-0.5" aria-label="Main">
            <button
              type="button"
              onClick={() => go({ name: "chat" })}
              aria-current={route.name === "chat" ? "page" : undefined}
              className={cn(NAV_ITEM, route.name === "chat" && NAV_ITEM_ACTIVE)}
            >
              <span className="h-4 w-4 shrink-0 text-center">☷</span>
              <span className="truncate">Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => go({ name: "chat" })}
              aria-current={route.name === "chat" ? "page" : undefined}
              className={cn(NAV_ITEM, route.name === "chat" && NAV_ITEM_ACTIVE)}
            >
              <MessageSquare className="h-4 w-4 shrink-0" />
              <span className="truncate">Chat</span>
            </button>
            <button
              type="button"
              onClick={() => go({ name: "files" })}
              aria-current={route.name === "files" ? "page" : undefined}
              className={cn(NAV_ITEM, route.name === "files" && NAV_ITEM_ACTIVE)}
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.files.navMyFiles}</span>
            </button>
            <button
              type="button"
              onClick={() => go({ name: "learn" })}
              aria-current={route.name === "learn" ? "page" : undefined}
              className={cn(NAV_ITEM, route.name === "learn" && NAV_ITEM_ACTIVE)}
            >
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.nav.learning}</span>
            </button>
            {isAuthenticated && !isGuest && (
              <button
                type="button"
                onClick={() => go({ name: "news" })}
                aria-current={route.name === "news" ? "page" : undefined}
                className={cn(NAV_ITEM, route.name === "news" && NAV_ITEM_ACTIVE)}
              >
                <Newspaper className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.nav.news}</span>
              </button>
            )}
          </nav>

          {/* ── Pinned ── */}
          <section className="mt-1.5 mb-1.5 flex min-h-0 flex-1 flex-col border-t border-line pt-2" aria-labelledby="pinned-heading">
            <div className="mb-1 flex shrink-0 items-center justify-between px-2.5">
              <h2 id="pinned-heading" className="font-heading text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                PINNED
              </h2>
            </div>

            <div className="mb-1 flex items-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2 text-center">
              <span className="h-4 w-4 text-amber-700 dark:text-gold" aria-hidden="true">
                <Pin className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11px] text-stone-500 dark:text-stone-400">No pinned items</span>
            </div>
          </section>

          {/* ── TODAY ── */}
          <section className="mt-1.5 flex min-h-0 flex-1 flex-col border-t border-line pt-2" aria-labelledby="today-heading">
            <div className="mb-1 flex shrink-0 items-center justify-between px-2.5">
              <h2 id="today-heading" className="font-heading text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                TODAY
              </h2>
            </div>

            <div className="flex flex-col gap-1.5 text-sm font-khmer text-stone-600 dark:text-stone-400 px-2.5">
              <span>• hi</span>
              <span>• hi</span>
              <span>• Summarise the AI policy brief</span>
            </div>
          </section>

          {/* ── History ── */}
          <section className="mt-3 flex min-h-0 flex-1 flex-col border-t border-line pt-3" aria-labelledby="recent-heading">
            <div className="mb-1 flex shrink-0 items-center justify-between px-2.5">
              <h2
                id="recent-heading"
                className="font-heading text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400"
              >
                {t.nav.history}
              </h2>
              {conversations.length > 0 && (
                <span className="text-[11px] font-medium tabular-nums text-stone-500">{conversations.length}</span>
              )}
            </div>

            {conversations.length > 0 && (
              <label className="mx-1 mb-1 flex shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-stone-500 transition-[border-color] focus-within:border-gold/60">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <input
                  type="search"
                  value={conversationSearch}
                  onChange={(event) => setConversationSearch(event.target.value)}
                  onKeyDown={(event) => event.key === "Escape" && setConversationSearch("")}
                  placeholder={t.nav.searchConversations}
                  aria-label={t.nav.searchConversations}
                  className="min-w-0 flex-1 bg-transparent text-[12px] text-stone-900 outline-none placeholder:text-stone-500 dark:text-stone-100 dark:placeholder:text-stone-400"
                />
              </label>
            )}

            {conversations.length === 0 ? (
              <div className="mx-1 mt-1 flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-6 text-center">
                <MessageSquare className="h-5 w-5 text-stone-500" aria-hidden="true" />
                <p className="font-khmer text-[13px] leading-relaxed text-stone-600 dark:text-stone-400">
                  {t.nav.conversationsHint}
                </p>
              </div>
            ) : visibleConversations.length === 0 ? (
              <p className="mx-2.5 mt-3 font-khmer text-[12px] leading-relaxed text-stone-500 dark:text-stone-400">
                {t.nav.noConversationsMatch}
              </p>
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
                        <p className="sticky top-0 z-[1] bg-panel px-2.5 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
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
                            className="w-full rounded-lg border border-gold/60 bg-surface px-2.5 py-1.5 font-khmer text-[13px] text-stone-900 focus:outline-none dark:text-stone-100"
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
                            className="rounded-md px-2 py-1 text-[11px] font-medium text-stone-600 transition hover:bg-raised dark:text-stone-300 cursor-pointer"
                          >
                            {t.files.cancel}
                          </button>
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "group/row flex items-center rounded-lg transition-colors",
                            isActive
                              ? "bg-raised text-amber-800 dark:text-gold"
                              : "text-stone-700 hover:bg-raised hover:text-stone-950 dark:text-stone-300 dark:hover:text-stone-100",
                          )}
                        >
                          <button
                            type="button"
                            data-testid="conversation-entry"
                            onClick={() => handleSelectConversation(conv)}
                            aria-current={isActive ? "true" : undefined}
                            title={`${conv.title}\n${formatFullDate(conv.updatedAt)}`}
                            className="min-w-0 flex-1 px-2.5 py-1.5 text-left cursor-pointer"
                          >
                            <span
                              className={cn(
                                "block truncate font-khmer text-[13px] leading-snug",
                                isActive ? "font-semibold" : "font-medium",
                              )}
                            >
                              {conv.title}
                            </span>
                          </button>
                          <div className="mr-1 flex shrink-0 items-center md:hidden md:group-hover/row:flex md:group-focus-within/row:flex">
                            <button
                              type="button"
                              onClick={() => {
                                setRenameTitle(conv.title);
                                setRenamingId(conv.id);
                              }}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-surface hover:text-amber-700 dark:text-stone-400 dark:hover:text-gold cursor-pointer"
                              aria-label={`Rename conversation: ${conv.title}`}
                              title="Rename conversation"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(conv.id)}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-rose-500/10 hover:text-rose-500 dark:text-stone-400 dark:hover:text-rose-400 cursor-pointer"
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
              </ul>
            )}
          </section>

          {/* ── Footer: Settings + theme toggle ── */}
          <div className="mt-2 flex shrink-0 items-center justify-between border-t border-line pt-2">
            <button
              type="button"
              onClick={() => openSettings("general")}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-stone-700 transition-colors hover:bg-raised dark:text-stone-300 cursor-pointer"
            >
              <Settings className="h-4 w-4 text-stone-500 dark:text-stone-400" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={() => dispatch(toggleTheme())}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-raised dark:text-stone-300 cursor-pointer"
              aria-label="Toggle theme"
            >
              <Moon className="h-4 w-4" />
            </button>
          </div>

          {/* ── Account cluster: account, theme, language and settings live here and only here ── */}
          <div ref={accountRef} className="relative mt-2 shrink-0 border-t border-line pt-2">
            {accountOpen && (
              <div className="absolute bottom-full left-0 right-0 z-50 mb-2 max-h-[calc(100dvh-5.5rem)] overflow-y-auto scrollbar-thin rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.24)]">
                {isAuthenticated && user && (
                  <div className="mb-1 flex items-center gap-2.5 border-b border-line px-2 py-2">
                    <KhmerProfileAvatar
                      name={user.name}
                      avatar={user.avatar}
                      size="sm"
                      role={user.role as "admin" | "user"}
                      showCrown={user.role === "admin"}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-stone-900 dark:text-stone-100">{user.name}</p>
                      <p className="truncate font-mono text-[11px] text-stone-500 dark:text-stone-400">{user.email}</p>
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
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-stone-200 cursor-pointer"
                >
                  <UserCheck className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                  <span>{isGuest ? t.topbar.createAccount : t.topbar.profile}</span>
                </button>

                <button
                  type="button"
                  onClick={() => dispatch(toggleTheme())}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-stone-200 cursor-pointer"
                >
                  {currentTheme === "dark" ? (
                    <Sun className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                  )}
                  <span>{currentTheme === "dark" ? t.topbar.lightBackground : t.topbar.darkBackground}</span>
                </button>

                <div className="px-2 py-1">
                  <LanguageDropdown inline className="w-full" />
                </div>

                <button
                  type="button"
                  onClick={() => openSettings("appearance")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-stone-200 cursor-pointer"
                >
                  <Palette className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                  <span>{t.settings.tabs.appearance}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openSettings("general")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-stone-200 cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                  <span>{t.nav.settings}</span>
                </button>

                {isAuthenticated && (
                  <div className="mt-1 border-t border-line pt-1">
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
                onClick={onToggleCollapse}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-stone-600 transition-colors hover:border-gold/50 hover:bg-raised md:flex dark:text-stone-300 cursor-pointer"
                title={t.nav.collapseSidebar}
                aria-label={t.nav.collapseSidebar}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAccountOpen((o) => !o)}
                aria-expanded={accountOpen}
                aria-label={t.topbar.account}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-raised cursor-pointer"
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
                      <span className="block truncate text-[13px] font-medium text-stone-800 dark:text-stone-200">
                        {user.name}
                      </span>
                      <span className="block truncate text-[11px] text-stone-500 dark:text-stone-400">
                        {user.role === "admin" ? "Administrator" : "User"}
                      </span>
                    </div>
                    <span aria-hidden="true" className="shrink-0 text-amber-700/70 dark:text-gold/60">
                      ⇕
                    </span>
                  </>
                ) : (
                  <>
                    <Settings className="h-4 w-4 shrink-0 text-stone-500" />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-stone-700 dark:text-stone-300">
                      {t.topbar.signIn}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
});
