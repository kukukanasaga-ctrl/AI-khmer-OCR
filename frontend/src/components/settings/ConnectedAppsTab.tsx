import { Calendar, FileText, GitBranch, HardDrive, Mail, MessageSquare } from "lucide-react";
import { useTranslation } from "../../i18n/useTranslation";
import { CARD_SURFACE, SettingsSection } from "./SettingsSection";

const APPS = [
  { id: "drive", name: "Google Drive", icon: HardDrive },
  { id: "gmail", name: "Gmail", icon: Mail },
  { id: "calendar", name: "Google Calendar", icon: Calendar },
  { id: "github", name: "GitHub", icon: GitBranch },
  { id: "notion", name: "Notion", icon: FileText },
  { id: "slack", name: "Slack", icon: MessageSquare },
];

/** Apps that Sastra AI can work with. Connections are not open yet. */
export function ConnectedAppsTab() {
  const { t } = useTranslation();

  return (
    <div className="space-y-5 animate-fade-in">
      <section className={CARD_SURFACE}>
        <p className="font-khmer text-[13px] leading-relaxed text-stone-600 dark:text-zinc-400">
          {t.settings.prefs.appsIntro}
        </p>
      </section>

      <SettingsSection title={t.settings.prefs.appsAvailable}>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {APPS.map(({ id, name, icon: Icon }) => (
            <li
              key={id}
              className="flex items-center gap-3.5 rounded-2xl border border-black/10 bg-white/55 p-4 dark:border-white/10 dark:bg-white/[0.035]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EFE4CF] bg-[#FBF6EC] text-[#d97706] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold text-stone-900 dark:text-stone-100">{name}</p>
              </div>
              <span className="shrink-0 rounded-full border border-black/10 bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-stone-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-400">
                {t.settings.prefs.comingSoon}
              </span>
            </li>
          ))}
        </ul>
      </SettingsSection>
    </div>
  );
}
