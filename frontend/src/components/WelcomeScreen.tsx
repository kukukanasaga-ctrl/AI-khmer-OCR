import { memo, type ReactNode } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";

interface WelcomeScreenProps {
  /** The composer, rendered here so the empty state is the place you start typing. */
  composer?: ReactNode;
}

/**
 * The empty state keeps the greeting and composer centered over the temple backdrop,
 * inviting the user to start typing. No buttons or lists live here: suggestions ride
 * with the composer itself.
 */
export default memo(function WelcomeScreen({ composer }: WelcomeScreenProps) {
  const { t } = useTranslation();
  const currentUser = useSelector((s: RootState) => s.auth.user);
  const firstName = currentUser?.name?.split(" ")[0];

  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center px-3 py-10 sm:px-6">
      {/* Balanced scrim over the wallpaper so the greeting stays readable */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/60 via-white/45 to-white/75 dark:from-black/10 dark:via-black/30 dark:to-black/55"
      />
      <div className="relative flex w-full max-w-[48rem] flex-col items-center">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-amber-500/25 blur-2xl"
          />
          <img
            src="/images/khmer-assets/khmer-medallion-lotus-4.webp"
            alt=""
            className="relative h-14 w-14 object-contain drop-shadow-[0_0_18px_rgba(245,158,11,0.55)]"
          />
        </div>
        <h1 className="mt-4 text-center font-heading text-[26px] font-bold leading-snug tracking-tight text-stone-900 dark:text-white dark:drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:text-[32px]">
          {t.welcome.greeting}
          {firstName && (
            <>
              , <span className="text-amber-500">{firstName}</span>
            </>
          )}
        </h1>
        <p className="mt-2 max-w-xl text-center font-khmer text-[13.5px] leading-relaxed text-stone-600 dark:text-zinc-200/90 dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] sm:text-[14.5px]">
          {t.welcome.subtitle}
        </p>
        <p className="mt-3 max-w-xl text-center text-[11.5px] text-stone-500 dark:text-zinc-300/80">
          Type a question, attach a file, or pick a suggestion below.
        </p>

        {/* The composer itself, so the first thing on screen is where you type. */}
        {composer && <div className="mt-7 w-full">{composer}</div>}
      </div>
    </div>
  );
});
