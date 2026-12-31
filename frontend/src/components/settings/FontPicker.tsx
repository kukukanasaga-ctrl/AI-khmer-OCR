import { useTranslation } from "../../i18n/useTranslation";
import { SettingsSection } from "./SettingsSection";
import { useDispatch, useSelector } from "react-redux";
import { Check } from "lucide-react";
import { toast } from "react-hot-toast";
import { setFontFamily } from "../../features/theme/themeSlice";
import { KHMER_FONT_PRESETS } from "../../data/fonts";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";

const VISIBLE_FONT_IDS = [
  "kantumruy",
  "battambang",
  "siemreap",
  "moul",
  "hanuman",
  "notoserif",
  "suwannaphum",
  "kdamthmor",
];

export function FontPicker() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { fontFamilyId } = useSelector((s: RootState) => s.theme);
  const fonts = KHMER_FONT_PRESETS.filter((item) => VISIBLE_FONT_IDS.includes(item.id));

  return (
    <SettingsSection title={t.settings.fontLabel}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fonts.map((item) => {
          const isSelected = fontFamilyId === item.id;
          const khmerName = item.nameKhmer.replace(/\s*\([^)]*\)\s*$/, "");
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                dispatch(setFontFamily(item.id));
                toast.success(`Khmer font set to "${item.nameEn}" (${khmerName})`);
              }}
              className={cn(
                "group relative flex flex-col rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40",
                isSelected
                  ? "border-amber-300/80 bg-[#FBF6EC] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-amber-500/40 dark:bg-amber-500/10"
                  : "border-black/10 bg-white/55 hover:border-amber-300/80 hover:bg-white/85 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]",
              )}
            >
              {isSelected && (
                <Check
                  className="absolute right-3 top-3 h-4 w-4 text-[#d97706] dark:text-amber-400"
                  strokeWidth={3}
                  aria-hidden="true"
                />
              )}
              <div className="flex min-w-0 items-baseline gap-2 pr-6">
                <span
                  className="truncate text-[14px] font-bold text-stone-900 dark:text-stone-100"
                  style={{ fontFamily: item.cssFamily }}
                >
                  {khmerName}
                </span>
                <span className="truncate text-[11.5px] font-medium text-stone-500 dark:text-stone-400">
                  {item.nameEn}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-black/[0.06] bg-white/65 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
                <p
                  className="text-[13px] leading-relaxed text-stone-800 dark:text-stone-100"
                  style={{ fontFamily: item.cssFamily }}
                >
                  {item.sampleKhmer}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </SettingsSection>
  );
}
