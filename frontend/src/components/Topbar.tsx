import { memo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { PanelLeft, PanelRightOpen, PanelRightClose } from "lucide-react";
import { cn } from "../lib/utils";
import { closeDock, openDock } from "../features/ui/uiSlice";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";

interface TopbarProps {
  onToggleMobileSidebar: () => void;
  onToggleCollapse: () => void;
  sidebarCollapsed: boolean;
  /** The conversation's title; the header answers "where am I", not "what app is this". */
  title?: string;
}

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
}: TopbarProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const dock = useSelector((s: RootState) => s.ui.dock);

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
        <button
          type="button"
          onClick={() => dispatch(dock ? closeDock() : openDock("files"))}
          aria-label={dock ? t.dock.close : t.dock.tools}
          aria-expanded={!!dock}
          aria-controls={dock ? "conversation-tools-panel" : undefined}
          title={dock ? t.dock.close : t.dock.tools}
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 cursor-pointer",
            dock
              ? "border-gold/50 bg-gold/10 text-amber-800 dark:text-gold"
              : "border-line bg-surface text-stone-600 hover:border-gold/50 hover:bg-raised dark:text-stone-300",
          )}
        >
          {dock ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
});
