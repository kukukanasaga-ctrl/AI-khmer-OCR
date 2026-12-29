import { memo, type ReactNode } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";

interface WelcomeScreenProps {
  /** The composer, rendered here so the empty state is the place you start typing. */
  composer?: ReactNode;
}

/**
 * The empty state keeps the greeting and composer centered, inviting the user to start typing.
 */
export default memo(function WelcomeScreen({ composer }: WelcomeScreenProps) {
  const { t } = useTranslation();
  const currentUser = useSelector((s: RootState) => s.auth.user);
  const firstName = currentUser?.name?.split(" ")[0];

  return (
    <div className="flex min-h-full w-full flex-col items-center justify-center px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex w-full max-w-[46rem] flex-col items-center">
        {/* The mark wears the same cream chip as the sign-in screen, so home reads as the same product. */}
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-amber-700/40 bg-[#f5f1e6] dark:border-gold/30 dark:bg-raised">
          <img
            src="/images/khmer-assets/khmer-medallion-lotus-4.webp"
            alt=""
            className="h-9 w-9 object-contain"
          />
        </div>
        <h1 className="mt-4 text-center font-heading text-2xl font-bold leading-snug text-amber-900 dark:text-stone-100 sm:text-3xl">
          {t.welcome.greeting}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-2 max-w-md text-center font-khmer text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          {t.welcome.subtitle}
        </p>

        {/* The composer itself, so the first thing on screen is where you type. */}
        {composer && <div className="mt-8 w-full">{composer}</div>}
      </div>
    </div>
  );
});
