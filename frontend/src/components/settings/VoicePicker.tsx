import { SettingsSection } from "./SettingsSection";
import { useTranslation } from "../../i18n/useTranslation";
import { Play, Square, CheckCircle2 } from "lucide-react";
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
            "w-[2px] rounded-full",
            active ? "bg-amber-500 motion-safe:animate-pulse" : "bg-stone-300 dark:bg-zinc-600",
          )}
          style={{ height: `${h}px`, animationDelay: `${i * 60}ms` }}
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
      <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
        {KHMER_VOICE_PERSONAS.map((v) => {
          const isSelected = selectedVoice === v.id;
          const isPreviewing = previewingVoice === v.id;
          return (
            <div
              key={v.id}
              onClick={() => {
                setSelectedVoice(v.id);
                localStorage.setItem("sastra_voice", v.id);
                toast.success(`បានកំណត់សំឡេង៖ ${v.name}`);
              }}
              className={cn(
                "group relative flex cursor-pointer select-none flex-col justify-between rounded-xl border p-3.5 transition-all duration-200",
                isSelected
                  ? "border-amber-500/60 bg-amber-500/[0.08] shadow-[0_10px_28px_-16px_rgba(245,158,11,0.55)] ring-1 ring-inset ring-amber-500/25"
                  : "border-black/10 bg-white/55 hover:border-amber-500/40 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-stone-900 transition-colors group-hover:text-amber-700 dark:text-zinc-100 dark:group-hover:text-amber-300">
                      {v.name}
                    </span>
                    <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">{v.role}</p>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-stone-600 dark:text-zinc-500">
                  {v.desc}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/5 pt-2.5 dark:border-white/[0.07]">
                <Waveform active={isPreviewing} />
                <button
                  type="button"
                  onClick={(e) => onPreviewVoice(v, e)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer",
                    isPreviewing
                      ? "amber-cta border-transparent"
                      : "border-black/10 bg-white/70 text-amber-700 hover:border-amber-500/45 hover:bg-amber-500/10 dark:border-white/10 dark:bg-white/[0.05] dark:text-amber-300",
                  )}
                  title="ចុចដើម្បីស្តាប់សំណាកសំឡេង"
                >
                  {isPreviewing ? (
                    <>
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>កំពុងចាក់...</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-2.5 w-2.5 fill-current" />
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
