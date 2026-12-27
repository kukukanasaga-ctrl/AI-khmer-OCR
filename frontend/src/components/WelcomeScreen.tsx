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
      </div>
    </div>
  );
});
