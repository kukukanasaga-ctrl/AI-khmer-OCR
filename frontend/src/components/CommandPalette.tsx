import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Search, MessageSquare, FolderOpen, GraduationCap, Newspaper, Settings, FileText, Pin, BookOpen, Sun, Moon } from "lucide-react";
import { fmt, navigate } from "../lib/route";
import { resetChat, setSessionId, setMessages } from "../features/chat/chatSlice";
import { toggleDock } from "../features/ui/uiSlice";
import { toggleTheme } from "../features/theme/themeSlice";
import type { RootState } from "../store";
import type { SavedConversation } from "../features/conversations/conversationsSlice";
import { cn } from "../lib/utils";
import { useTranslation } from "../i18n/useTranslation";

interface Command {
  id: string;
  label: string;
  group: string;
  icon: typeof Search;
  run: () => void;
}

/**
 * ⌘K: one place to reach every destination, tool and conversation. It is the fastest path for
 * people who already know the app, and it never hides anything that is also reachable by clicking.
 */
export default function CommandPalette({
  open,
  onClose,
  onStopStream,
}: {
  open: boolean;
  onClose: () => void;
  /** Ends an answer still streaming, so none of it lands in the conversation being opened. */
  onStopStream?: () => void;
}) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const currentTheme = useSelector((s: RootState) => s.theme.current);
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      // Focus after the dialog paints, or the caret lands in a detached node.
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const openConversation = (conv: SavedConversation) => {
    onStopStream?.();
    dispatch(resetChat());
    if (conv.sessionId) dispatch(setSessionId(conv.sessionId));
    dispatch(setMessages(conv.messages));
    navigate({ name: "chat" });
  };

  const commands = useMemo<Command[]>(() => {
    const go = (to: Parameters<typeof navigate>[0], label: string, group: string, icon: Command["icon"]): Command => ({
      id: `go:${label}`,
      label,
      group,
      icon,
      run: () => navigate(to),
    });
    const list: Command[] = [
      go({ name: "chat" }, t.nav.newChat, t.palette.groupGoTo, MessageSquare),
      go({ name: "files" }, t.files.navMyFiles, t.palette.groupGoTo, FolderOpen),
      go({ name: "learn" }, t.nav.learning, t.palette.groupGoTo, GraduationCap),
      go({ name: "settings" }, t.nav.settings, t.palette.groupGoTo, Settings),
      { id: "dock:files", label: t.dock.files, group: t.palette.groupTools, icon: FileText, run: () => dispatch(toggleDock("files")) },
      { id: "dock:pins", label: t.dock.pins, group: t.palette.groupTools, icon: Pin, run: () => dispatch(toggleDock("pins")) },
      { id: "dock:sources", label: t.dock.sources, group: t.palette.groupTools, icon: BookOpen, run: () => dispatch(toggleDock("sources")) },
      {
        id: "theme",
        label: currentTheme === "dark" ? t.palette.toLight : t.palette.toDark,
        group: t.palette.groupTools,
        icon: currentTheme === "dark" ? Sun : Moon,
        run: () => dispatch(toggleTheme()),
      },
    ];
    if (isAuthenticated && !isGuest) {
      list.splice(3, 0, go({ name: "news" }, t.nav.news, t.palette.groupGoTo, Newspaper));
    }
    for (const conv of conversations) {
      list.push({
        id: `conv:${conv.id}`,
        label: conv.title,
        group: t.palette.groupConversations,
        icon: MessageSquare,
        run: () => openConversation(conv),
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, currentTheme, isAuthenticated, isGuest, t, dispatch]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return commands.slice(0, 12);
    return commands.filter((c) => c.label.toLocaleLowerCase().includes(q)).slice(0, 20);
  }, [commands, query]);

  useEffect(() => setActive(0), [query]);

  // Arrow keys move `active` without moving focus, so the row has to be brought into view.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  if (!open) return null;

  const run = (cmd: Command | undefined) => {
    if (!cmd) return;
    onClose();
    cmd.run();
  };

  const activeId = filtered[active] ? `${listboxId}-option-${active}` : undefined;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh]">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.a11y.searchAndCommands}
        // The input is the only focusable element, so Tab keeps the caret there instead of
        // walking out of the dialog into the page behind it.
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            inputRef.current?.focus();
          }
        }}
        className="relative z-10 flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-stone-500" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => (filtered.length ? (i + 1) % filtered.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(filtered[active]);
              }
            }}
            placeholder={t.palette.placeholder}
            aria-label={t.palette.placeholder}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-stone-900 outline-none placeholder:text-stone-500 dark:text-stone-100 dark:placeholder:text-stone-400"
          />
          <kbd className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] text-stone-500">Esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5 scrollbar-thin">
          {filtered.length === 0 ? (
            <p role="status" className="px-3 py-6 text-center text-[13px] text-stone-500 dark:text-stone-400">
              {fmt(t.palette.nothingMatches, { query })}
            </p>
          ) : (
            <div role="listbox" id={listboxId} aria-label={t.palette.placeholder}>
              {filtered.map((cmd, i) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    role="option"
                    id={`${listboxId}-option-${i}`}
                    aria-selected={i === active}
                    tabIndex={-1}
                    data-active={i === active ? "true" : undefined}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => run(cmd)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer",
                      i === active ? "bg-raised text-stone-900 dark:text-stone-100" : "text-stone-700 dark:text-stone-300",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" />
                    <span className="min-w-0 flex-1 truncate">{cmd.label}</span>
                    <span className="shrink-0 text-[11px] text-stone-400 dark:text-stone-500">{cmd.group}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
