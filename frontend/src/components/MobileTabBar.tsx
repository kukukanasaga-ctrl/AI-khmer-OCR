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
      "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] transition-colors cursor-pointer",
      active
        ? "font-semibold text-amber-600 dark:text-amber-400"
        : "text-stone-500 dark:text-zinc-500",
    );

  const dot = (active: boolean) =>
    active && (
      <span
        aria-hidden="true"
        className="absolute top-1 h-1 w-1 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.9)]"
      />
    );

  return (
    <nav
      aria-label="Primary"
      className="flex shrink-0 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-white/[0.07] md:hidden"
    >
      <button
        type="button"
        onClick={() => navigate({ name: "chat" })}
        aria-current={route.name === "chat" ? "page" : undefined}
        className={item(route.name === "chat")}
      >
        {dot(route.name === "chat")}
        <MessageSquare className="h-4 w-4" />
        <span>{t.nav.newChat}</span>
      </button>
      <button
        type="button"
        onClick={() => navigate({ name: "files" })}
        aria-current={route.name === "files" ? "page" : undefined}
        className={item(route.name === "files")}
      >
        {dot(route.name === "files")}
        <FolderOpen className="h-4 w-4" />
        <span>{t.files.navMyFiles}</span>
      </button>
      <button
        type="button"
        onClick={() => navigate({ name: "learn" })}
        aria-current={route.name === "learn" ? "page" : undefined}
        className={item(route.name === "learn")}
      >
        {dot(route.name === "learn")}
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
          {dot(route.name === "news")}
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
        {dot(route.name === "settings")}
        <User className="h-4 w-4" />
        <span>You</span>
      </button>
    </nav>
  );
}
