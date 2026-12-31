import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import {
  Check,
  Folder,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import type { RootState } from "../../store";
import type { SavedConversation } from "../../features/conversations/conversationsSlice";
import {
  deleteConversation,
  renameConversation,
} from "../../features/conversations/conversationsSlice";
import {
  apiErrorMessage,
  useCreateFolderMutation,
  useListFoldersQuery,
} from "../../features/workspace/workspaceApi";
import { setAuthModalOpen } from "../../features/auth/authSlice";
import { navigate } from "../../lib/route";
import { useTranslation } from "../../i18n/useTranslation";
import { cn } from "../../lib/utils";

interface ChatSidebarProps {
  className?: string;
  /** Ends the mobile drawer when the user collapses it. */
  onCollapse: () => void;
  activeSessionId: string | null;
  /** Title of the live conversation when it has not been saved to Recent yet. */
  activeTitle: string;
  hasActiveConversation: boolean;
  onNewChat: () => void;
  onOpenConversation: (conversation: SavedConversation) => void;
}

interface ThreadRow {
  key: string;
  title: string;
  conversation: SavedConversation | null;
  active: boolean;
}

/**
 * The collapsible left sidebar beside an active conversation: compose/search,
 * Notebooks backed by workspace folders, Recent threads, and Settings pinned
 * to the bottom.
 */
export default function ChatSidebar({
  className,
  onCollapse,
  activeSessionId,
  activeTitle,
  hasActiveConversation,
  onNewChat,
  onOpenConversation,
}: ChatSidebarProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const userEmail = useSelector((s: RootState) => s.auth.user?.email?.trim().toLowerCase() || "guest");
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const canUseWorkspace = isAuthenticated && !isGuest;
  const { data: folders = [] } = useListFoldersQuery(undefined, { skip: !canUseWorkspace });
  const [createFolder, { isLoading: creatingNotebook }] = useCreateFolderMutation();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [addingNotebook, setAddingNotebook] = useState(false);
  const [notebookName, setNotebookName] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const notebookRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (addingNotebook) notebookRef.current?.focus();
  }, [addingNotebook]);

  useEffect(() => {
    if (!menuId) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-thread-menu]")) return;
      setMenuId(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuId(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuId]);

  const threads = useMemo<ThreadRow[]>(() => {
    const q = query.trim().toLowerCase();
    const savedHasActive =
      !!activeSessionId && conversations.some((c) => c.sessionId === activeSessionId);
    const rows: ThreadRow[] = [];

    if (hasActiveConversation && !savedHasActive) {
      const title = activeTitle.trim() || t.nav.newChat;
      if (!q || title.toLowerCase().includes(q)) {
        rows.push({ key: "__active__", title, conversation: null, active: true });
      }
    }

    for (const conversation of conversations) {
      if (q && !conversation.title.toLowerCase().includes(q)) continue;
      rows.push({
        key: conversation.id,
        title: conversation.title,
        conversation,
        active: !!activeSessionId && conversation.sessionId === activeSessionId,
      });
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, activeSessionId, activeTitle, hasActiveConversation, query, t.nav.newChat]);

  const startRename = (conversation: SavedConversation) => {
    setMenuId(null);
    setRenamingId(conversation.id);
    setRenameValue(conversation.title);
  };

  const commitRename = (conversation: SavedConversation) => {
    const title = renameValue.trim();
    if (title && title !== conversation.title) {
      dispatch(renameConversation({ id: conversation.id, title, userEmail }));
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const submitNotebook = async (event: FormEvent) => {
    event.preventDefault();
    const name = notebookName.trim();
    if (!name || creatingNotebook) return;
    try {
      const folder = await createFolder({ name }).unwrap();
      setNotebookName("");
      setAddingNotebook(false);
      navigate({ name: "files", folderId: folder.id });
    } catch (error) {
      toast.error(apiErrorMessage(error, t.chatSidebar.createFailed));
    }
  };

  return (
    <aside
      aria-label={t.a11y.sidebar}
      className={cn(
        "flex h-full w-[260px] shrink-0 flex-col border-r border-stone-200/80 bg-[#F8F9FA] text-stone-800 dark:border-white/[0.07] dark:bg-[#111214] dark:text-zinc-100",
        className,
      )}
    >
      {/* Brand + collapse */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 pt-3">
        <button
          type="button"
          onClick={() => navigate({ name: "chat" })}
          className="flex min-w-0 items-center gap-2 rounded-full px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer"
          aria-label="Sastra AI"
        >
          <img
            src="/images/khmer-assets/khmer-medallion-lotus-4.webp"
            alt=""
            className="h-7 w-7 shrink-0 object-contain"
          />
          <span className="truncate font-heading text-[16px] font-bold tracking-tight text-stone-900 dark:text-white">
            Sastra AI
          </span>
        </button>
        <button
          type="button"
          onClick={onCollapse}
          aria-label={t.nav.collapseSidebar}
          title={t.nav.collapseSidebar}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-black/[0.06] hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
        >
          <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>

      {/* Primary actions */}
      <div className="shrink-0 space-y-1 px-2.5 pb-2">
        <button
          type="button"
          onClick={onNewChat}
          className="flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13.5px] font-medium text-stone-800 transition-colors hover:bg-black/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-100 dark:hover:bg-white/[0.07] cursor-pointer"
        >
          <SquarePen className="h-[18px] w-[18px] shrink-0 text-stone-600 dark:text-zinc-300" aria-hidden="true" />
          {t.chatSidebar.newThread}
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchOpen((open) => !open);
            if (searchOpen) setQuery("");
          }}
          aria-expanded={searchOpen}
          className="flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13.5px] font-medium text-stone-700 transition-colors hover:bg-black/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-200 dark:hover:bg-white/[0.07] cursor-pointer"
        >
          <Search className="h-[18px] w-[18px] shrink-0 text-stone-600 dark:text-zinc-300" aria-hidden="true" />
          {t.chatSidebar.searchThreads}
        </button>

        {searchOpen && (
          <div className="relative px-1 pt-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.chatSidebar.searchPlaceholder}
              aria-label={t.chatSidebar.searchPlaceholder}
              className="h-9 w-full rounded-full border border-stone-200 bg-white pl-8 pr-8 text-[12.5px] text-stone-800 outline-none placeholder:text-stone-400 focus:border-amber-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t.common.clear}
                className="absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-stone-400 hover:bg-black/[0.06] hover:text-stone-700 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Notebooks / projects */}
      <section aria-label={t.chatSidebar.notebooks} className="shrink-0 px-2.5 pb-2">
        <div className="flex items-center justify-between px-2 pb-1 pt-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500 dark:text-zinc-500">
            {t.chatSidebar.notebooks}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!canUseWorkspace) {
              dispatch(setAuthModalOpen(true));
              return;
            }
            setAddingNotebook((open) => !open);
          }}
          aria-expanded={addingNotebook}
          className="flex w-full items-center gap-2 rounded-full px-3 py-1.5 text-left text-[13px] font-medium text-stone-600 transition-colors hover:bg-black/[0.05] hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.07] dark:hover:text-white cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t.chatSidebar.addNotebook}
        </button>

        {addingNotebook && (
          <form onSubmit={(event) => void submitNotebook(event)} className="mt-1 flex items-center gap-1 px-1">
            <input
              ref={notebookRef}
              value={notebookName}
              onChange={(event) => setNotebookName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setAddingNotebook(false);
                  setNotebookName("");
                }
              }}
              placeholder={t.chatSidebar.notebookName}
              aria-label={t.chatSidebar.notebookName}
              maxLength={80}
              className="h-8 min-w-0 flex-1 rounded-full border border-stone-200 bg-white px-3 text-[12.5px] text-stone-800 outline-none placeholder:text-stone-400 focus:border-amber-300 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={!notebookName.trim() || creatingNotebook}
              aria-label={t.chatSidebar.createNotebook}
              title={t.chatSidebar.createNotebook}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white transition-colors hover:bg-amber-600 disabled:opacity-40 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        )}

        <div className="mt-0.5 max-h-[26vh] overflow-y-auto scrollbar-thin">
          {folders.length === 0 ? (
            <p className="px-3 py-1.5 text-[12px] text-stone-400 dark:text-zinc-500">
              {t.chatSidebar.noNotebooks}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {folders.map((folder) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    onClick={() => navigate({ name: "files", folderId: folder.id })}
                    title={folder.name}
                    className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-left text-[13px] text-stone-600 transition-colors hover:bg-black/[0.05] hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.07] dark:hover:text-white cursor-pointer"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recent threads */}
      <section aria-label={t.chatSidebar.recent} className="flex min-h-0 flex-1 flex-col px-2.5">
        <h2 className="shrink-0 px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500 dark:text-zinc-500">
          {t.chatSidebar.recent}
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto pb-2 scrollbar-thin">
          {threads.length === 0 ? (
            <p className="px-3 py-2 text-[12px] text-stone-400 dark:text-zinc-500">
              {query ? t.nav.noConversationsMatch : t.chatSidebar.noThreads}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {threads.map((row) => {
                const conversation = row.conversation;
                const isRenaming = !!conversation && renamingId === conversation.id;

                if (isRenaming && conversation) {
                  return (
                    <li key={row.key} className="px-1 py-0.5">
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onBlur={() => commitRename(conversation)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitRename(conversation);
                          } else if (event.key === "Escape") {
                            setRenamingId(null);
                            setRenameValue("");
                          }
                        }}
                        aria-label={t.chatSidebar.rename}
                        maxLength={120}
                        className="h-8 w-full rounded-full border border-amber-300 bg-white px-3 text-[12.5px] text-stone-800 outline-none dark:border-amber-400/40 dark:bg-white/[0.06] dark:text-zinc-100"
                      />
                    </li>
                  );
                }

                return (
                  <li key={row.key} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        if (conversation) onOpenConversation(conversation);
                      }}
                      aria-current={row.active ? "page" : undefined}
                      title={row.title}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-full py-2 pl-3 pr-9 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
                        row.active
                          ? "bg-[#FBF6EC] font-medium text-amber-900 ring-1 ring-amber-200/70 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20"
                          : "text-stone-600 hover:bg-black/[0.05] hover:text-stone-900 dark:text-zinc-300 dark:hover:bg-white/[0.07] dark:hover:text-white",
                      )}
                    >
                      <MessageSquare
                        className={cn(
                          "h-4 w-4 shrink-0",
                          row.active ? "text-amber-600 dark:text-amber-300" : "text-stone-400 dark:text-zinc-500",
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate">{row.title}</span>
                    </button>

                    {conversation && (
                      <button
                        type="button"
                        data-thread-menu
                        onClick={(event) => {
                          event.stopPropagation();
                          setMenuId((current) => (current === conversation.id ? null : conversation.id));
                        }}
                        aria-label={`${t.chatSidebar.moreActions}: ${row.title}`}
                        aria-haspopup="menu"
                        aria-expanded={menuId === conversation.id}
                        title={t.chatSidebar.moreActions}
                        className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-stone-500 opacity-0 transition-opacity hover:bg-black/[0.08] hover:text-stone-900 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 group-hover:opacity-100 dark:text-zinc-400 dark:hover:bg-white/[0.1] dark:hover:text-white cursor-pointer data-[open=true]:opacity-100"
                        data-open={menuId === conversation.id}
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {conversation && menuId === conversation.id && (
                      <div
                        role="menu"
                        data-thread-menu
                        aria-label={t.chatSidebar.moreActions}
                        className="absolute right-1 top-full z-30 mt-1 w-36 rounded-xl border border-stone-200 bg-white p-1 shadow-[0_12px_30px_rgba(16,24,40,0.16)] dark:border-white/10 dark:bg-[#1D1E22]"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => startRename(conversation)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-stone-700 transition-colors hover:bg-black/[0.05] hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-200 dark:hover:bg-white/[0.07] dark:hover:text-white cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.chatSidebar.rename}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuId(null);
                            dispatch(deleteConversation({ id: conversation.id, userEmail }));
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-rose-600 transition-colors hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.chatSidebar.delete}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Pinned footer */}
      <div className="shrink-0 border-t border-stone-200/80 p-2 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => navigate({ name: "settings" })}
          className="flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13.5px] font-medium text-stone-700 transition-colors hover:bg-black/[0.05] hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-200 dark:hover:bg-white/[0.07] dark:hover:text-white cursor-pointer"
        >
          <Settings className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {t.nav.settings}
        </button>
      </div>
    </aside>
  );
}
