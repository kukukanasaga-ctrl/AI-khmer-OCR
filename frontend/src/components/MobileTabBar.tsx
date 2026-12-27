import { useSelector } from "react-redux";
import { MessageSquare, FolderOpen, GraduationCap, Newspaper, User } from "lucide-react";
import { navigate, useRoute } from "../lib/route";
import { cn } from "../lib/utils";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";
import type { SettingsTab } from "./settings/types";

/**
 * Phone navigation. On a small screen the rail is a drawer, so the destinations need a
 * permanent home: a tab bar, which is where every chat app puts them.
 */
export default function MobileTabBar({ onOpenSettings }: { onOpenSettings: (tab: SettingsTab) => void }) {
  const { t } = useTranslation();
  const route = useRoute();
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);

  const item = (active: boolean) =>
    cn(
      "flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] transition-colors cursor-pointer",
      active ? "font-medium text-amber-700 dark:text-gold" : "text-stone-500 dark:text-stone-400",
    );

  return (
    <nav
      aria-label="Primary"
      className="flex shrink-0 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <button
        type="button"
        onClick={() => navigate({ name: "chat" })}
        aria-current={route.name === "chat" ? "page" : undefined}
        className={item(route.name === "chat")}
      >
        <MessageSquare className="h-4 w-4" />
        <span>{t.nav.newChat}</span>
      </button>
      <button
        type="button"
        onClick={() => navigate({ name: "files" })}
        aria-current={route.name === "files" ? "page" : undefined}
        className={item(route.name === "files")}
      >
        <FolderOpen className="h-4 w-4" />
        <span>{t.files.navMyFiles}</span>
      </button>
      <button
        type="button"
        onClick={() => navigate({ name: "learn" })}
        aria-current={route.name === "learn" ? "page" : undefined}
        className={item(route.name === "learn")}
      >
        <GraduationCap className="h-4 w-4" />
        <span>{t.nav.learning}</span>
      </button>
      {isAuthenticated && !isGuest && (
        <button
          type="button"
          onClick={() => navigate({ name: "news" })}
          aria-current={route.name === "news" ? "page" : undefined}
          className={item(route.name === "news")}
        >
          <Newspaper className="h-4 w-4" />
          <span>{t.nav.news}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => onOpenSettings("account")}
        aria-current={route.name === "settings" ? "page" : undefined}
        className={item(route.name === "settings")}
      >
        <User className="h-4 w-4" />
        <span>You</span>
      </button>
    </nav>
  );
}
