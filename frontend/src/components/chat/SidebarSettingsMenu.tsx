import { useEffect, useRef, useState } from "react";
import { Globe, History, Puzzle, Settings, Sparkle, UserCog } from "lucide-react";
import type { SettingsTab } from "../settings/types";
import { navigate } from "../../lib/route";
import { useTranslation } from "../../i18n/useTranslation";
import { cn } from "../../lib/utils";

interface MenuItem {
  id: string;
  labelKey:
    | "manageSharedLinks"
    | "chatHistory"
    | "personalization"
    | "connectedApps"
    | "manageWatermarking"
    | "allSettings";
  icon: typeof Settings;
  tab: SettingsTab;
}

const PRIMARY_ITEMS: MenuItem[] = [
  { id: "shared-links", labelKey: "manageSharedLinks", icon: Globe, tab: "privacy" },
  { id: "chat-history", labelKey: "chatHistory", icon: History, tab: "privacy" },
  { id: "personalization", labelKey: "personalization", icon: UserCog, tab: "general" },
  { id: "connected-apps", labelKey: "connectedApps", icon: Puzzle, tab: "provider" },
  { id: "media-watermarking", labelKey: "manageWatermarking", icon: Sparkle, tab: "appearance" },
];

const ALL_SETTINGS_ITEM: MenuItem = {
  id: "all-settings",
  labelKey: "allSettings",
  icon: Settings,
  tab: "general",
};

/**
 * Bottom-of-sidebar Settings trigger and floating menu. The menu sits just outside
 * the sidebar over the chat, closes on outside click / Escape, and routes each row
 * into the matching Settings section.
 */
export function SidebarSettingsMenu() {
  const { t } = useTranslation();
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isSettingsMenuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsSettingsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSettingsMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSettingsMenuOpen]);

  const openSettingsTab = (tab: SettingsTab) => {
    setIsSettingsMenuOpen(false);
    navigate({ name: "settings", tab });
  };

  const renderItem = (item: MenuItem) => {
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        role="menuitem"
        onClick={() => openSettingsTab(item.tab)}
        className="group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3 text-left text-sm transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:hover:bg-white/5"
      >
        <Icon
          className="h-5 w-5 shrink-0 text-neutral-400 transition-colors group-hover:text-[#d97706] dark:group-hover:text-amber-300"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">{t.nav[item.labelKey]}</span>
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isSettingsMenuOpen}
        aria-controls="sidebar-settings-menu"
        onClick={() => setIsSettingsMenuOpen((open) => !open)}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
          isSettingsMenuOpen
            ? "bg-neutral-200/80 font-medium text-neutral-900 dark:bg-white/10 dark:text-white"
            : "font-medium text-stone-700 hover:bg-black/[0.05] hover:text-stone-950 dark:text-zinc-200 dark:hover:bg-white/[0.07] dark:hover:text-white",
        )}
      >
        <Settings
          className={cn(
            "h-[18px] w-[18px] shrink-0 transition-colors",
            isSettingsMenuOpen ? "text-[#b45309] dark:text-amber-300" : "",
          )}
          aria-hidden="true"
        />
        <span>{t.nav.settings}</span>
      </button>

      {isSettingsMenuOpen && (
        <div
          id="sidebar-settings-menu"
          role="menu"
          aria-label={t.nav.settings}
          className="fixed left-[268px] bottom-4 z-50 w-72 animate-fade-in rounded-3xl border border-neutral-200 bg-white p-2 text-neutral-800 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-[#1e1e1e] dark:text-neutral-200"
        >
          <div className="flex flex-col gap-1">
            {PRIMARY_ITEMS.map(renderItem)}
            <div
              role="separator"
              className="my-1 border-t border-neutral-200/80 dark:border-white/10"
            />
            {renderItem(ALL_SETTINGS_ITEM)}
          </div>
        </div>
      )}
    </div>
  );
}

export default SidebarSettingsMenu;
