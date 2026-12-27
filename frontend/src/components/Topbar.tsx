import { memo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { PanelLeft, FileText, Pin, BookOpen } from "lucide-react";
import { cn } from "../lib/utils";
import { toggleDock, type DockTab } from "../features/ui/uiSlice";
import type { RootState } from "../store";
import ModelPicker from "./ModelPicker";
import { useTranslation } from "../i18n/useTranslation";

interface TopbarProps {
  onToggleMobileSidebar: () => void;
  onToggleCollapse: () => void;
  sidebarCollapsed: boolean;
  /** The conversation's title; the header answers "where am I", not "what app is this". */
  title?: string;
  /** Hide the model picker (e.g. on the empty/landing chat). */
  hideModelPicker?: boolean;
}

const DOCK_BUTTONS: { id: DockTab; icon: typeof FileText }[] = [
  { id: "files", icon: FileText },
  { id: "pins", icon: Pin },
  { id: "sources", icon: BookOpen },
];

/**
 * The conversation header. It carries the conversation title, the model, and the tools that
 * support the conversation. Account, theme and language are not here: they belong to the rail,
 * so each control has exactly one home.
 */
export default memo(function Topbar({
  onToggleMobileSidebar,
  onToggleCollapse,
  sidebarCollapsed,
  title,
  hideModelPicker,
}: TopbarProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const dock = useSelector((s: RootState) => s.ui.dock);
  const pinnedCount = useSelector((s: RootState) => s.pin.pinned.length);
  const selectedDocs = useSelector((s: RootState) => s.documents.selected.length);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && window.innerWidth < 768) onToggleMobileSidebar();
            else onToggleCollapse();
          }}
          className={cn(
            "h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-stone-600 transition-colors hover:border-gold/50 hover:bg-raised hover:text-amber-700 dark:text-stone-300 dark:hover:text-gold cursor-pointer",
            sidebarCollapsed ? "flex" : "flex md:hidden",
          )}
          title={`${t.nav.expandSidebar} (Ctrl+B)`}
          aria-label={t.nav.expandSidebar}
        >
          <PanelLeft className="h-4 w-4" />
        </button>
        <h1 className="min-w-0 truncate text-[14px] font-medium text-stone-900 dark:text-stone-100">
          {title || t.nav.newChat}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {!hideModelPicker && <ModelPicker />}
        <div className="hidden items-center gap-1 sm:flex">
          {DOCK_BUTTONS.map((b) => {
            const Icon = b.icon;
            const active = dock === b.id;
            const count = b.id === "pins" ? pinnedCount : b.id === "files" ? selectedDocs : 0;
            const label = b.id === "files" ? t.dock.files : b.id === "pins" ? t.dock.pins : t.dock.sources;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => dispatch(toggleDock(b.id))}
                aria-pressed={active}
                aria-label={count > 0 ? `${label} (${count})` : label}
                title={label}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[12px] transition-colors cursor-pointer",
                  active
                    ? "border-gold/50 bg-gold/10 text-amber-800 dark:text-gold"
                    : "border-line bg-surface text-stone-600 hover:border-gold/50 hover:bg-raised dark:text-stone-300",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{label}</span>
                {count > 0 && <span className="tabular-nums">{count}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
});
