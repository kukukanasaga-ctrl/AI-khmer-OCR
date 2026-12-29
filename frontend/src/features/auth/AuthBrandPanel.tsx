import AuthBrand from "./AuthBrand";
import type { AuthCopy } from "./authCopy";

/** Left-hand branding panel of the login page (wide screens only). */
export default function AuthBrandPanel({ copy }: { copy: AuthCopy }) {
  return (
    <div className="hidden flex-col justify-between bg-[#f5f1e6] p-6 sm:p-8 lg:flex lg:p-10 dark:bg-panel">
      <AuthBrand />

      <div className="flex flex-1 flex-col justify-center py-8">
        <p className="mb-2 font-khmer text-sm text-stone-600 dark:text-stone-400">{copy.heroEyebrow}</p>
        <h1 className="mb-4 font-heading text-3xl font-bold leading-snug text-amber-900 sm:text-4xl sm:leading-snug dark:text-stone-100">
          {copy.heroTitle}
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-stone-600 dark:text-stone-400">{copy.heroBody}</p>
      </div>

      <div className="text-center">
        <span className="text-lg text-amber-700 dark:text-gold" aria-hidden="true">◆</span>
        <p className="mt-2 font-khmer text-sm text-stone-700 dark:text-stone-300">{copy.wisdomQuote}</p>
        <p className="mt-1 font-heading text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">{copy.wisdomSub}</p>
      </div>
    </div>
  );
}
