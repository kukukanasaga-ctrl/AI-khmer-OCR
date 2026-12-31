import { SettingsSection } from "./SettingsSection";
import { useTranslation } from "../../i18n/useTranslation";
import { Play, Square, Check } from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "../../lib/utils";
import { KHMER_VOICE_PERSONAS, type VoicePersona } from "./constants";

interface VoicePickerProps {
  selectedVoice: string;
  setSelectedVoice: (voiceId: string) => void;
  previewingVoice: string | null;
  onPreviewVoice: (v: VoicePersona, e: React.MouseEvent) => void;
}

/** Decorative waveform that reacts while a voice is being previewed. */
function Waveform({ active }: { active: boolean }) {
  const bars = [3, 7, 5, 10, 6, 12, 8, 4, 9, 6, 11, 5, 8, 3];
  return (
    <span className="flex h-5 items-center gap-[2px]" aria-hidden="true">
      {bars.map((h, i) => (
        <span
          key={i}
          className={cn(
            "w-[2px] rounded-full transition-colors",
            active
              ? "motion-safe:animate-voice-wave"
              : "bg-stone-300 dark:bg-zinc-600",
          )}
          style={{
            height: `${h}px`,
            backgroundColor: active ? "#d97706" : undefined,
            animationDelay: `${i * 60}ms`,
          }}
        />
      ))}
    </span>
  );
}

export function VoicePicker({
  selectedVoice,
  setSelectedVoice,
  previewingVoice,
  onPreviewVoice,
}: VoicePickerProps) {
  const { t } = useTranslation();
  return (
    <SettingsSection title={t.settings.prefs.voice} description={t.settings.prefs.voiceDesc}>
      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
        {KHMER_VOICE_PERSONAS.map((v) => {
          const isSelected = selectedVoice === v.id;
          const isPreviewing = previewingVoice === v.id;
          return (
            <div
              key={v.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedVoice(v.id);
                localStorage.setItem("sastra_voice", v.id);
                toast.success(v.name);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedVoice(v.id);
                  localStorage.setItem("sastra_voice", v.id);
                }
              }}
              className={cn(
                "group relative flex cursor-pointer select-none flex-col justify-between rounded-2xl border p-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40",
                isSelected
                  ? "border-amber-300/80 bg-[#FBF6EC] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-amber-500/40 dark:bg-amber-500/10"
                  : "border-black/10 bg-white/55 hover:border-amber-300/80 hover:bg-white/85 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]",
              )}
            >
              <div>
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold",
                      isSelected
                        ? "border-amber-300/80 bg-white text-[#d97706] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                        : "border-black/10 bg-white text-stone-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300",
                    )}
                    aria-hidden="true"
                  >
                    {v.initial}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-khmer text-[13px] font-bold text-stone-900 dark:text-zinc-100">
                      {v.name}
                    </span>
                    <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">{v.role}</p>
                  </div>
                  {isSelected && (
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706] dark:text-amber-400"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className="mt-3 line-clamp-2 font-khmer text-[12px] leading-relaxed text-stone-600 dark:text-zinc-400">
                  {v.sampleText}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/5 pt-3 dark:border-white/[0.07]">
                <Waveform active={isPreviewing} />
                <button
                  type="button"
                  aria-pressed={isPreviewing}
                  onClick={(e) => onPreviewVoice(v, e)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all cursor-pointer",
                    isPreviewing
                      ? "border-amber-300/80 bg-[#FBF6EC] text-[#b45309] dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
                      : "border-black/10 bg-white/70 text-[#b45309] hover:border-amber-300/80 hover:bg-[#FBF6EC] dark:border-white/10 dark:bg-white/[0.05] dark:text-amber-300",
                  )}
                >
                  {isPreviewing ? (
                    <>
                      <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </SettingsSection>
  );
}
