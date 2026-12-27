import { lazy, Suspense } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FileText, Pin, BookOpen, X } from "lucide-react";
import { closeDock, toggleDock, type DockTab } from "../../features/ui/uiSlice";
import type { RootState } from "../../store";
import type { Message } from "../../types/chat";
import { cn } from "../../lib/utils";
import { useListDocumentsQuery } from "../../features/chat/chatApi";
import { useTranslation } from "../../i18n/useTranslation";
import DockFiles from "./DockFiles";
import DockPins from "./DockPins";

const DockSources = lazy(() => import("./DockSources"));

const TABS: { id: DockTab; icon: typeof FileText }[] = [
  { id: "files", icon: FileText },
  { id: "pins", icon: Pin },
  { id: "sources", icon: BookOpen },
];

/**
 * The right-hand dock: one supporting tool at a time, beside the conversation rather than over
 * it. It is a column of the layout, so nothing it shows can cover the messages.
 */
export default function Dock({ messages }: { messages: Message[] }) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const dock = useSelector((s: RootState) => s.ui.dock);
  const citationFocus = useSelector((s: RootState) => s.ui.citationFocus);
  const sourcesMessage = useSelector((s: RootState) => s.ui.sourcesMessage);
  const pinnedCount = useSelector((s: RootState) => s.pin.pinned.length);
  const selectedDocs = useSelector((s: RootState) => s.documents.selected.length);
  // Keep the document list warm, as the old modal did, so the tab is populated when it opens.
  useListDocumentsQuery();

  if (!dock) return null;

  return (
    <aside
      id="conversation-tools-panel"
      aria-label={t.dock.tools}
      className="relative z-10 flex h-full flex-col border-l border-line bg-panel lg:w-80 lg:shrink-0 max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-40 max-lg:w-80 max-lg:shadow-2xl"
    >
      <div className="flex h-14 shrink-0 items-center gap-1.5 border-b border-line px-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = dock === tab.id;
          const count = tab.id === "pins" ? pinnedCount : tab.id === "files" ? selectedDocs : 0;
          const label = tab.id === "files" ? t.dock.files : tab.id === "pins" ? t.dock.pins : t.dock.sources;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => dispatch(toggleDock(tab.id))}
              aria-pressed={active}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-[background-color,border-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 cursor-pointer",
                active
                  ? "border-line-strong bg-surface font-medium text-stone-900 shadow-sm dark:bg-raised dark:text-stone-100"
                  : "border-transparent text-stone-600 hover:bg-raised dark:text-stone-400",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
              {count > 0 && (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] tabular-nums",
                    active ? "bg-raised text-stone-600 dark:bg-panel dark:text-stone-300" : "bg-surface text-stone-500 dark:bg-panel",
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => dispatch(closeDock())}
          className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-raised hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 dark:text-stone-400 dark:hover:text-stone-100 cursor-pointer"
          aria-label={t.dock.close}
          title={t.dock.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {dock === "files" && <DockFiles />}
      {dock === "pins" && <DockPins />}
      {dock === "sources" && (
        <Suspense fallback={<div className="p-4 text-[13px] text-stone-500">{t.dock.loadingSources}</div>}>
          <DockSources messages={messages} focusMessage={sourcesMessage} focusCitation={citationFocus} />
        </Suspense>
      )}
    </aside>
  );
}
