import { useState } from "react";
import { useTranslation } from "../../i18n/useTranslation";
import { useDispatch, useSelector } from "react-redux";
import { Check, Sparkles } from "lucide-react";
import { toast } from "react-hot-toast";
import { selectModel } from "../../features/provider/providerSlice";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";
import { SettingsSection } from "./SettingsSection";

const GEMINI_DESCRIPTION =
  "High-speed sovereign multimodal AI with deep Khmer NLP reasoning, image understanding, and live web research.";

const RESPONSE_STYLE_KEY = "sastra_response_style";
type ResponseStyle = "concise" | "balanced" | "detailed";

function loadResponseStyle(): ResponseStyle {
  try {
    const value = localStorage.getItem(RESPONSE_STYLE_KEY);
    if (value === "concise" || value === "balanced" || value === "detailed") return value;
  } catch {
    /* noop */
  }
  return "balanced";
}

const SELECT_CARD_ON =
  "border-amber-300/80 bg-[#FBF6EC] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-amber-500/40 dark:bg-amber-500/10";
const SELECT_CARD_OFF =
  "border-black/10 bg-white/55 hover:border-amber-300/80 hover:bg-white/85 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]";

export function ProviderTab() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const models = useSelector((s: RootState) => s.provider.models);
  const { selectedModelId } = useSelector((s: RootState) => s.provider);
  const selectedModel = models.find((m) => m.id === selectedModelId) ?? models[0];
  const [responseStyle, setResponseStyle] = useState<ResponseStyle>(loadResponseStyle);

  const chooseModel = (id: string, name: string) => {
    dispatch(selectModel(id));
    toast.success(`Switched AI Engine to ${name}`);
  };

  const capabilities = [
    { label: t.settings.prefs.contextWindow, value: t.settings.prefs.contextWindowValue },
    { label: t.settings.prefs.khmerNlp, value: t.settings.prefs.khmerNlpValue },
    { label: t.settings.prefs.multimodal, value: t.settings.prefs.multimodalValue },
    { label: t.settings.prefs.webGrounding, value: t.settings.prefs.webGroundingValue },
  ];

  const styles: { id: ResponseStyle; title: string; description: string }[] = [
    { id: "concise", title: t.settings.prefs.styleConcise, description: t.settings.prefs.styleConciseDesc },
    { id: "balanced", title: t.settings.prefs.styleBalanced, description: t.settings.prefs.styleBalancedDesc },
    { id: "detailed", title: t.settings.prefs.styleDetailed, description: t.settings.prefs.styleDetailedDesc },
  ];

  const selectStyle = (style: ResponseStyle) => {
    setResponseStyle(style);
    try {
      localStorage.setItem(RESPONSE_STYLE_KEY, style);
    } catch {
      /* noop */
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {selectedModel && (
        <SettingsSection title={t.settings.prefs.activeModel}>
          <button
            type="button"
            aria-pressed
            onClick={() => chooseModel(selectedModel.id, selectedModel.name)}
            className="group relative flex w-full items-start gap-3.5 rounded-2xl border border-amber-300/80 bg-[#FBF6EC] p-4 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all duration-200 dark:border-amber-500/40 dark:bg-amber-500/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-white text-[#d97706] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 pr-6">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">{selectedModel.name}</h4>
                <span className="rounded-full border border-amber-300/80 bg-white/80 px-2 py-0.5 text-[10px] font-bold text-[#b45309] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                  {t.settings.prefs.recommended}
                </span>
                <span className="rounded-full border border-black/10 bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300">
                  {t.settings.prefs.cloudHosted}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
                {selectedModel.name === "Google Gemini 4 Hydrogen"
                  ? GEMINI_DESCRIPTION
                  : selectedModel.description || GEMINI_DESCRIPTION}
              </p>
            </div>
            <Check
              className="absolute right-3.5 top-3.5 h-4 w-4 text-[#d97706] dark:text-amber-400"
              strokeWidth={3}
              aria-hidden="true"
            />
          </button>
        </SettingsSection>
      )}

      <SettingsSection title={t.settings.prefs.capabilities}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {capabilities.map((cap) => (
            <div
              key={cap.label}
              className="rounded-xl border border-black/10 bg-white/55 p-3.5 dark:border-white/10 dark:bg-white/[0.035]"
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-500">
                {cap.label}
              </p>
              <p className="mt-1 text-[13px] font-bold text-stone-900 dark:text-zinc-100">{cap.value}</p>
            </div>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        title={t.settings.prefs.defaultResponseStyle}
        description={t.settings.prefs.responseStyleDesc}
      >
        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          role="radiogroup"
          aria-label={t.settings.prefs.defaultResponseStyle}
        >
          {styles.map((style) => {
            const active = responseStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={style.title}
                onClick={() => selectStyle(style.id)}
                className={cn(
                  "relative flex min-h-[84px] flex-col items-start justify-center gap-1 rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40",
                  active ? SELECT_CARD_ON : SELECT_CARD_OFF,
                )}
              >
                {active && (
                  <Check
                    className="absolute right-3 top-3 h-4 w-4 text-[#d97706] dark:text-amber-400"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                )}
                <span className="pr-5 text-[13.5px] font-bold text-stone-900 dark:text-stone-100">
                  {style.title}
                </span>
                <span className="text-[11.5px] leading-snug text-stone-500 dark:text-zinc-400">
                  {style.description}
                </span>
              </button>
            );
          })}
        </div>
      </SettingsSection>
    </div>
  );
}
