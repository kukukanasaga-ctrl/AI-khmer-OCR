import { memo, type ReactNode } from "react";
import { useSelector } from "react-redux";
import { ArrowRight } from "lucide-react";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";

interface WelcomeScreenProps {
  onPick: (prompt: string) => void;
  /** The composer, rendered here so the empty state is the place you start typing. */
  composer?: ReactNode;
}

/**
 * The empty state. The composer comes first and the suggestions are plain rows beneath it:
 * an empty screen should invite typing, not advertise the product. Rows are drawn from the
 * same prompts as before, so nothing that worked stops working.
 */
export default memo(function WelcomeScreen({ onPick, composer }: WelcomeScreenProps) {
  const { t } = useTranslation();
  const currentUser = useSelector((s: RootState) => s.auth.user);
  const firstName = currentUser?.name?.split(" ")[0];

  // The four task cards, flattened into one row each: title plus what it does.
  const rows = [
    { id: "angkor" as const, card: t.welcome.cards.angkor },
    { id: "tech" as const, card: t.welcome.cards.tech },
    { id: "language" as const, card: t.welcome.cards.language },
    { id: "economy" as const, card: t.welcome.cards.economy },
  ];

  return (
    <div className="flex min-h-full w-full flex-col items-center justify-center px-3 py-8 sm:px-6">
      <div className="flex w-full max-w-[46rem] flex-col items-center">
        <img
          src="/images/khmer-assets/khmer-medallion-lotus-4.webp"
          alt=""
          className="h-9 w-9 object-contain"
        />
        <h1 className="mt-3 text-center font-heading text-[22px] font-bold leading-snug text-stone-900 dark:text-stone-100 sm:text-[26px]">
          {t.welcome.greeting}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1 text-center font-khmer text-[14px] text-stone-600 dark:text-stone-400">
          {t.welcome.subtitle}
        </p>

        {/* The composer itself, so the first thing on screen is where you type. */}
        {composer && <div className="mt-6 w-full">{composer}</div>}

        <ul className="mt-5 flex w-full flex-col gap-0.5">
          {rows.map(({ id, card }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onPick(card.prompt)}
                className="group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-raised cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-700 dark:group-hover:text-gold" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-stone-800 group-hover:text-amber-800 dark:text-stone-200 dark:group-hover:text-gold">
                    {card.title}
                  </span>
                  <span className="block truncate font-khmer text-[12px] text-stone-500 dark:text-stone-400">
                    {card.desc}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
});
