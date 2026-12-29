import { cn } from "../../lib/utils";
import { AUTH_COPY } from "./authCopy";

/** The Sastra AI lockup (mark + wordmark), shared by the login page's two panels. */
export default function AuthBrand({ className }: { className?: string }) {
  const copy = AUTH_COPY.en;
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-700/40 bg-[#f5f1e6] dark:border-gold/30 dark:bg-raised">
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6 text-amber-800 dark:text-gold"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-heading text-sm font-bold uppercase leading-none tracking-wide text-amber-900 dark:text-gold">{copy.brand}</span>
        <span className="font-khmer text-xs text-stone-600 dark:text-stone-400">{copy.tagline}</span>
      </div>
    </div>
  );
}
