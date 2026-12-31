import { useState } from "react";
import { useTranslation } from "../../i18n/useTranslation";
import { SettingsSection } from "./SettingsSection";
import { useDispatch, useSelector } from "react-redux";
import { Check, ChevronDown, ChevronUp, ImageOff } from "lucide-react";
import { toast } from "react-hot-toast";
import { setBackgroundId } from "../../features/theme/themeSlice";
import { BACKGROUND_PRESETS, NO_BACKGROUND_ID } from "../../data/backgrounds";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";

const INITIAL_WALLPAPER_COUNT = 7;

export function WallpaperGallery() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { backgroundId, current: currentTheme } = useSelector((s: RootState) => s.theme);
  const noWallpaperSelected = backgroundId === NO_BACKGROUND_ID;
  const [showAll, setShowAll] = useState(false);
  const visiblePresets = showAll ? BACKGROUND_PRESETS : BACKGROUND_PRESETS.slice(0, INITIAL_WALLPAPER_COUNT);
  const hasMore = BACKGROUND_PRESETS.length > INITIAL_WALLPAPER_COUNT;

  const cardClass = (selected: boolean) =>
    cn(
      "group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40",
      selected
        ? "border-amber-300/80 bg-[#FBF6EC] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-amber-500/40 dark:bg-amber-500/10"
        : "border-black/10 bg-white/55 hover:border-amber-300/80 hover:bg-white/85 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]",
    );

  const ActiveCheck = () => (
    <span
      className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border border-amber-200/80 bg-white/95 text-[#d97706] shadow-sm dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
      aria-hidden="true"
    >
      <Check className="h-3 w-3 stroke-[3]" />
    </span>
  );

  return (
    <SettingsSection title={t.settings.prefs.wallpaper} description={t.settings.prefs.wallpaperDesc}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* No Wallpaper (Solid Background) option */}
        <button
          type="button"
          aria-pressed={noWallpaperSelected}
          onClick={() => {
            dispatch(setBackgroundId(NO_BACKGROUND_ID));
            toast.success("Wallpaper removed (solid background)");
          }}
          className={cardClass(noWallpaperSelected)}
        >
          <div
            className={cn(
              "relative flex h-24 w-full items-center justify-center border-b border-line",
              currentTheme === "light" ? "bg-white text-stone-400" : "bg-[#0B0D0A] text-stone-500",
            )}
          >
            <div className="flex flex-col items-center gap-1.5">
              <ImageOff className="h-5 w-5 text-amber-700/80 dark:text-gold/80" />
              <span className="text-[10.5px] font-medium">
                {currentTheme === "light" ? "Solid White" : "Solid Black"}
              </span>
            </div>
            {noWallpaperSelected && <ActiveCheck />}
          </div>

          <div className="w-full p-3">
            <p className="truncate font-khmer text-[11px] font-bold text-amber-700 dark:text-gold">
              គ្មានផ្ទាំងរូបភាព
            </p>
            <p className="mt-0.5 truncate text-xs font-bold text-stone-900 dark:text-stone-100">
              No Wallpaper
            </p>
          </div>
        </button>

        {visiblePresets.map((item) => {
          const isSelected = backgroundId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                dispatch(setBackgroundId(item.id));
                toast.success(`Wallpaper set to "${item.nameEn}"`);
              }}
              className={cardClass(isSelected)}
            >
              <div className="relative h-24 w-full overflow-hidden bg-panel">
                <img
                  src={item.src}
                  alt=""
                  className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                {isSelected && <ActiveCheck />}
              </div>

              <div className="w-full p-3">
                <p className="truncate font-khmer text-[11px] font-bold text-amber-700 dark:text-gold">
                  {item.nameKm}
                </p>
                <p className="mt-0.5 truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                  {item.nameEn}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll((value) => !value)}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/60 px-4 py-2 text-[12.5px] font-semibold text-stone-700 transition-colors hover:border-amber-300/80 hover:bg-[#FBF6EC] hover:text-[#b45309] dark:border-white/10 dark:bg-white/[0.035] dark:text-zinc-300 dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
          >
            {showAll ? t.settings.prefs.showFewerWallpapers : t.settings.prefs.showAllWallpapers}
            {showAll ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </SettingsSection>
  );
}
