import { useDispatch, useSelector } from "react-redux";
import { setReplyLanguage, setResponseLanguage, type ReplyLanguage } from "../../features/chat/chatSlice";
import { SUPPORTED_LANGUAGES } from "../LanguageDropdown";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";
import { useTranslation } from "../../i18n/useTranslation";
import { SettingsSection } from "./SettingsSection";

const OPTION =
  "relative flex flex-col items-start justify-center gap-1 rounded-xl border px-3 py-3 text-left transition-all duration-200 cursor-pointer";
const OPTION_ON =
  "border-amber-500/60 bg-amber-500/[0.08] text-amber-800 ring-1 ring-inset ring-amber-500/25 shadow-[0_10px_28px_-16px_rgba(245,158,11,0.55)] dark:text-amber-300";
const OPTION_OFF =
  "border-black/10 bg-white/55 text-stone-700 hover:border-amber-500/40 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.035] dark:text-zinc-300 dark:hover:bg-white/[0.06]";

/** Language of menus, buttons and labels. */
export function InterfaceLanguageSection() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const current = useSelector((s: RootState) => s.chat.responseLanguage || "km");

  return (
    <SettingsSection title={t.settings.prefs.interfaceLanguage} description={t.settings.prefs.interfaceLanguageDesc}>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="radiogroup" aria-label={t.settings.prefs.interfaceLanguage}>
        {SUPPORTED_LANGUAGES.map((lang) => (
          <button
            key={lang.code}
            type="button"
            role="radio"
            aria-checked={current === lang.code}
            onClick={() => dispatch(setResponseLanguage(lang.code))}
            className={cn(OPTION, current === lang.code ? OPTION_ON : OPTION_OFF)}
          >
            <span className="flex w-full items-center justify-between">
              <span className="text-xl leading-none" aria-hidden="true">{lang.flag}</span>
              {current === lang.code && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[#1a1204]" aria-hidden="true">
                  <span className="text-[9px] font-bold">✓</span>
                </span>
              )}
            </span>
            <span className="font-khmer text-[13px] font-semibold">{lang.name}</span>
            {lang.enName !== lang.name && <span className="text-[11px] text-stone-500 dark:text-zinc-400">{lang.enName}</span>}
          </button>
        ))}
      </div>
    </SettingsSection>
  );
}

/** Language of the AI's answers; "Auto" answers in the language you write in. */
export function ReplyLanguageSection() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const current = useSelector((s: RootState) => s.chat.replyLanguage || "auto");
  const options: { code: ReplyLanguage; flag: string; name: string; sub: string }[] = [
    { code: "auto", flag: "✨", name: t.settings.prefs.replyAuto, sub: t.settings.prefs.replyAutoDesc },
    ...SUPPORTED_LANGUAGES.map((l) => ({ code: l.code as ReplyLanguage, flag: l.flag, name: l.name, sub: l.enName })),
  ];

  return (
    <SettingsSection title={t.settings.prefs.replyLanguage} description={t.settings.prefs.replyLanguageDesc}>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5" role="radiogroup" aria-label={t.settings.prefs.replyLanguage}>
        {options.map((o) => (
          <button
            key={o.code}
            type="button"
            role="radio"
            aria-checked={current === o.code}
            onClick={() => dispatch(setReplyLanguage(o.code))}
            className={cn(OPTION, current === o.code ? OPTION_ON : OPTION_OFF)}
          >
            <span className="flex w-full items-center justify-between">
              <span className="text-xl leading-none" aria-hidden="true">{o.flag}</span>
              {current === o.code && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[#1a1204]" aria-hidden="true">
                  <span className="text-[9px] font-bold">✓</span>
                </span>
              )}
            </span>
            <span className="font-khmer text-[13px] font-semibold">{o.name}</span>
            {o.sub !== o.name && <span className="text-[11px] leading-snug text-stone-500 dark:text-zinc-400">{o.sub}</span>}
          </button>
        ))}
      </div>
    </SettingsSection>
  );
}
