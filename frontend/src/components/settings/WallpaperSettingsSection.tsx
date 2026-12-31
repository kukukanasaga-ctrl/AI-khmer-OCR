import { useDispatch, useSelector } from "react-redux";
import { NO_BACKGROUND_ID } from "../../data/backgrounds";
import { setBackgroundOpacity } from "../../features/theme/themeSlice";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";
import { useTranslation } from "../../i18n/useTranslation";
import { SettingsSection } from "./SettingsSection";

/** How strongly the temple artwork shows behind the chat. */
export function WallpaperSettingsSection() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { backgroundOpacity, backgroundId } = useSelector((s: RootState) => s.theme);
  const noWallpaper = backgroundId === NO_BACKGROUND_ID;
  const levels = [
    { label: t.settings.prefs.subtle, value: 0.45 },
    { label: t.settings.prefs.balanced, value: 0.7 },
    { label: t.settings.prefs.vivid, value: 0.9 },
  ];

  return (
    <SettingsSection title={t.settings.prefs.intensity} description={t.settings.prefs.intensityDesc}>
      <div className="flex flex-wrap items-center gap-3">
        <div
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-black/10 bg-white/55 p-1 backdrop-blur-md transition-opacity dark:border-white/10 dark:bg-white/[0.035]",
            noWallpaper && "opacity-45",
          )}
          role="radiogroup"
          aria-label={t.settings.prefs.intensity}
        >
          {levels.map((lvl) => {
            const active = Math.abs(backgroundOpacity - lvl.value) < 0.1;
            return (
              <button
                key={lvl.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={noWallpaper}
                onClick={() => dispatch(setBackgroundOpacity(lvl.value))}
                className={cn(
                  "rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40",
                  active
                    ? "bg-[#FBF6EC] text-[#b45309] shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:bg-amber-500/15 dark:text-amber-300"
                    : "text-stone-600 hover:bg-black/5 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100",
                )}
              >
                {lvl.label}
              </button>
            );
          })}
        </div>
        {noWallpaper && (
          <span className="text-xs text-stone-500 dark:text-stone-400">
            Select a wallpaper image below to adjust brightness.
          </span>
        )}
      </div>
    </SettingsSection>
  );
}
