import AuthBrand from "./AuthBrand";
import type { AuthCopy } from "./authCopy";

/** Left-hand branding panel of the login page (wide screens only). */
export default function AuthBrandPanel({ copy }: { copy: AuthCopy }) {
  return (
    <div className="hidden flex-col justify-between bg-[#f5f1e6] p-8 sm:p-10 lg:flex dark:bg-panel">
      <AuthBrand />

      <div className="flex flex-1 flex-col justify-center py-8">
        <p className="mb-2 font-khmer text-sm text-stone-600 dark:text-stone-400">{copy.heroEyebrow}</p>
        <h1 className="mb-4 text-3xl font-bold leading-tight text-amber-900 sm:text-4xl dark:text-stone-100">
          {copy.heroTitle}
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-stone-600 dark:text-stone-400">{copy.heroBody}</p>
      </div>

      <div className="text-center">
        <span className="text-lg text-amber-700 dark:text-gold" aria-hidden="true">◆</span>
        <p className="mt-2 font-khmer text-sm text-stone-700 dark:text-stone-300">{copy.wisdomQuote}</p>
        <p className="mt-1 text-xs uppercase tracking-widest text-stone-500 dark:text-stone-400">{copy.wisdomSub}</p>
      </div>
    </div>
  );
}
