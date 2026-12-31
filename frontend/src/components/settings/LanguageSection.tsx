import { useDispatch, useSelector } from "react-redux";
import { Check, Sparkles } from "lucide-react";
import { setReplyLanguage, setResponseLanguage, type ReplyLanguage } from "../../features/chat/chatSlice";
import { SUPPORTED_LANGUAGES } from "../LanguageDropdown";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";
import { useTranslation } from "../../i18n/useTranslation";
import { SettingsSection } from "./SettingsSection";

const CARD =
  "relative flex min-h-[92px] flex-col items-start justify-center gap-1 rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40";
const CARD_ON =
  "border-amber-300/80 bg-[#FBF6EC] text-stone-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-50";
const CARD_OFF =
  "border-black/10 bg-white/55 text-stone-700 hover:border-amber-300/80 hover:bg-white/85 dark:border-white/10 dark:bg-white/[0.035] dark:text-zinc-300 dark:hover:bg-white/[0.06]";

function SelectedCheck() {
  return (
    <Check
      className="absolute right-3 top-3 h-4 w-4 text-[#d97706] dark:text-amber-400"
      strokeWidth={3}
      aria-hidden="true"
    />
  );
}

/** Language of menus, buttons and labels. */
export function InterfaceLanguageSection() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const current = useSelector((s: RootState) => s.chat.responseLanguage || "en");

  return (
    <SettingsSection title={t.settings.prefs.interfaceLanguage} description={t.settings.prefs.interfaceLanguageDesc}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label={t.settings.prefs.interfaceLanguage}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const selected = current === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => dispatch(setResponseLanguage(lang.code))}
              className={cn(CARD, selected ? CARD_ON : CARD_OFF)}
            >
              {selected && <SelectedCheck />}
              <span className="font-khmer text-[13.5px] font-semibold leading-snug">{lang.name}</span>
              {lang.enName !== lang.name && (
                <span className="text-[11.5px] leading-snug text-stone-500 dark:text-zinc-400">{lang.enName}</span>
              )}
            </button>
          );
        })}
      </div>
    </SettingsSection>
  );
}

/** Language of the AI's answers; "Auto" answers in the language you write in. */
export function ReplyLanguageSection() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const current = useSelector((s: RootState) => s.chat.replyLanguage || "en");
  const options: { code: ReplyLanguage; name: string; sub?: string; sparkle?: boolean }[] = [
    { code: "auto", name: t.settings.prefs.replyAuto, sub: t.settings.prefs.replyAutoDesc, sparkle: true },
    ...SUPPORTED_LANGUAGES.map((l) => ({
      code: l.code as ReplyLanguage,
      name: l.name,
      sub: l.enName !== l.name ? l.enName : undefined,
    })),
  ];

  return (
    <SettingsSection title={t.settings.prefs.replyLanguage} description={t.settings.prefs.replyLanguageDesc}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5" role="radiogroup" aria-label={t.settings.prefs.replyLanguage}>
        {options.map((o) => {
          const selected = current === o.code;
          return (
            <button
              key={o.code}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => dispatch(setReplyLanguage(o.code))}
              className={cn(CARD, selected ? CARD_ON : CARD_OFF)}
            >
              {selected && <SelectedCheck />}
              <span className="flex items-center gap-1.5 pr-5">
                {o.sparkle && <Sparkles className="h-4 w-4 shrink-0 text-[#d97706] dark:text-amber-400" aria-hidden="true" />}
                <span className="font-khmer text-[13.5px] font-semibold leading-snug">{o.name}</span>
              </span>
              {o.sub && <span className="text-[11.5px] leading-snug text-stone-500 dark:text-zinc-400">{o.sub}</span>}
            </button>
          );
        })}
      </div>
    </SettingsSection>
  );
}
