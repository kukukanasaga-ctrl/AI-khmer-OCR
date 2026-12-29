import { useState, useRef, useEffect, useLayoutEffect, memo, type ReactNode } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Check, ChevronDown, Languages, MessageSquareText, Sparkles } from "lucide-react";
import { cn } from "../lib/utils";
import {
  setReplyLanguage,
  setResponseLanguage,
  type ReplyLanguage,
  type ResponseLanguage,
} from "../features/chat/chatSlice";
import { useTranslation } from "../i18n/useTranslation";
import type { RootState } from "../store";

export interface LanguageOption {
  code: ResponseLanguage;
  name: string;
  enName: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "km", name: "ភាសាខ្មែរ", enName: "Khmer", flag: "🇰🇭" },
  { code: "en", name: "English", enName: "English", flag: "🇬🇧" },
  { code: "fr", name: "Français", enName: "French", flag: "🇫🇷" },
  { code: "zh", name: "中文", enName: "Chinese", flag: "🇨🇳" },
];

/** Shown when a reply language is picked (in that language). */
const REPLY_TOASTS: Record<ResponseLanguage, string> = {
  km: "AI នឹងឆ្លើយជាភាសាខ្មែរ (Khmer)",
  en: "AI will respond in English",
  fr: "L'IA répondra en français",
  zh: "AI 将以中文进行回复",
};

const OPTION =
  "flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50";
const OPTION_ON = "bg-gold/15 text-amber-800 ring-1 ring-inset ring-gold/45 dark:text-gold";
const OPTION_OFF = "text-stone-700 hover:bg-raised dark:text-stone-300";

interface LanguageDropdownProps {
  size?: "sm" | "md";
  className?: string;
  placement?: "top" | "bottom";
  /**
   * Render as a menu row that opens in place, one column wide. Use this inside a narrow
   * popover (the sidebar account menu) so the menu cannot spill over the conversation.
   */
  inline?: boolean;
}

/**
 * One menu, two settings: the language the AI replies in (Auto = the language of your message)
 * and the interface language (menus, buttons and labels). The same settings as Settings → Language.
 */
export const LanguageDropdown = memo(function LanguageDropdown({
  size = "md",
  className,
  placement = "top",
  inline = false,
}: LanguageDropdownProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const p = t.settings.prefs;
  const interfaceLang = useSelector((s: RootState) => s.chat.responseLanguage || "km");
  const replyLang = useSelector((s: RootState) => s.chat.replyLanguage || "auto");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Keep the open menu on screen: on a phone the button sits left of the profile menu, so a
  // right-aligned menu would run off the left edge. Shift it sideways to keep a 12px margin.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!open || !menu || inline) return;
    const fit = () => {
      menu.style.translate = "";
      const { left, right } = menu.getBoundingClientRect();
      const margin = 12;
      const dx = left < margin ? margin - left : right > window.innerWidth - margin ? window.innerWidth - margin - right : 0;
      if (dx) menu.style.translate = `${Math.round(dx)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [open, inline]);

  const ui = SUPPORTED_LANGUAGES.find((l) => l.code === interfaceLang) || SUPPORTED_LANGUAGES[0];
  const reply = replyLang === "auto" ? null : SUPPORTED_LANGUAGES.find((l) => l.code === replyLang) || null;
  const summary = `${p.replyLanguage}: ${reply ? reply.name : p.replyAuto} · ${p.interfaceLanguage}: ${ui.name}`;

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  // The menu stays open so both languages can be set in one go.
  const chooseReply = (code: ReplyLanguage) => {
    if (code === replyLang) return;
    dispatch(setReplyLanguage(code));
    if (code === "auto") {
      toast.success(`${p.replyLanguage}: ${p.replyAuto} · ${p.replyAutoDesc}`, { icon: "✨", duration: 2500 });
    } else {
      toast.success(REPLY_TOASTS[code], { icon: SUPPORTED_LANGUAGES.find((l) => l.code === code)?.flag, duration: 2500 });
    }
  };

  const chooseInterface = (code: ResponseLanguage) => {
    if (code !== interfaceLang) dispatch(setResponseLanguage(code));
  };

  const option = (key: string, selected: boolean, onClick: () => void, icon: ReactNode, label: string, sub?: string) => (
    <button
      key={key}
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(OPTION, selected ? OPTION_ON : OPTION_OFF)}
    >
      {/* A neutral chip keeps the flag — or its two-letter fallback — the same size on every OS. */}
      <span
        className={cn(
          "flex h-5 w-6 shrink-0 items-center justify-center rounded-[5px] border text-[12px] leading-none",
          selected
            ? "border-gold/40 bg-surface/80 dark:bg-surface/40"
            : "border-line/70 bg-surface/70 dark:border-line-strong/60 dark:bg-raised/50",
        )}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-khmer text-[12.5px] font-medium leading-tight">{label}</span>
        {sub && <span className="mt-0.5 block font-khmer text-[10px] leading-snug text-stone-500 dark:text-stone-400">{sub}</span>}
      </span>
      {selected && <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />}
    </button>
  );

  const column = (icon: ReactNode, title: string, hint: string, children: ReactNode) => (
    <section className="min-w-0 px-1 py-1" role="radiogroup" aria-label={title}>
      <header className="mb-1.5 px-1">
        <span className="flex items-center gap-1.5">
          <span className="shrink-0 text-amber-700/80 dark:text-gold/80" aria-hidden="true">{icon}</span>
          <span className="min-w-0 truncate font-khmer text-[11px] font-semibold text-stone-500 dark:text-stone-400">{title}</span>
        </span>
        <span className="mt-0.5 block font-khmer text-[10px] leading-snug text-stone-400 dark:text-stone-500">{hint}</span>
      </header>
      <div className="space-y-0.5">{children}</div>
    </section>
  );

  return (
    <div ref={dropdownRef} className={cn("relative", inline ? "w-full" : "inline-block", className)}>
      {inline ? (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-raised dark:text-stone-200 cursor-pointer",
            open && "bg-raised text-amber-800 dark:text-gold",
          )}
          title={summary}
          aria-label={summary}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <Languages className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" />
          <span className="min-w-0 flex-1 truncate">{ui.name}</span>
          <ChevronDown
            className={cn("h-3.5 w-3.5 shrink-0 text-stone-500 transition-transform dark:text-stone-400", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      ) : (
        /* Just an icon; the current choices are in the tooltip and the label read by screen readers. */
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "flex items-center justify-center rounded-xl border border-line-strong bg-surface text-stone-700 dark:text-stone-300 transition-colors hover:border-gold/60 hover:bg-raised hover:text-amber-700 dark:hover:text-gold shadow-xs cursor-pointer",
            size === "sm" ? "h-8 w-8" : "h-7 w-7 sm:h-8 sm:w-8",
            open && "border-gold/80 bg-raised text-amber-700 dark:text-gold ring-1 ring-gold/30",
          )}
          title={summary}
          aria-label={summary}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <Languages className="h-4 w-4" />
        </button>
      )}

      {open && (
        <div
          ref={menuRef}
          role="dialog"
          aria-label={summary}
          className={cn(
            "z-50 animate-fade-in",
            inline
              /* In a narrow popover the panel is an inset group on the popover's own surface, so the
                 menu has a single scroll area instead of a nested one that clips its last row. */
              ? "mt-1 w-full rounded-xl border border-line bg-raised/25 p-1"
              : cn(
                  "absolute w-[30rem] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-5rem)] overflow-y-auto scrollbar-thin rounded-2xl border border-line-strong bg-surface shadow-2xl shadow-black/20 dark:shadow-black",
                  placement === "top" ? "bottom-full mb-2 left-0 sm:left-auto" : "top-full mt-2 right-0",
                ),
          )}
        >
          {/* Left: the language the AI replies in. Right: the language of menus, buttons and labels. */}
          <div className={cn("grid divide-line", inline ? "grid-cols-1 divide-y" : "grid-cols-2 divide-x")}>
            {column(
              <MessageSquareText className="h-3.5 w-3.5" />,
              p.replyLanguage,
              p.replyLanguageDesc,
              <>
                {option("auto", replyLang === "auto", () => chooseReply("auto"), <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-gold" />, p.replyAuto, p.replyAutoDesc)}
                {SUPPORTED_LANGUAGES.map((lang) => option(lang.code, replyLang === lang.code, () => chooseReply(lang.code), lang.flag, lang.name))}
              </>,
            )}
            {column(
              <Languages className="h-3.5 w-3.5" />,
              p.interfaceLanguage,
              p.interfaceLanguageDesc,
              SUPPORTED_LANGUAGES.map((lang) => option(lang.code, interfaceLang === lang.code, () => chooseInterface(lang.code), lang.flag, lang.name)),
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default LanguageDropdown;
