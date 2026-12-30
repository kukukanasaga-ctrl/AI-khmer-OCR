import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

/** Shared look for a clickable/selectable card so every tab highlights alike. */
export const SELECT_CARD =
  "group relative cursor-pointer rounded-2xl border p-4 transition-all duration-200";
export const SELECT_CARD_ON =
  "border-amber-500/40 bg-amber-500/10";
export const SELECT_CARD_OFF =
  "border-black/10 bg-white/55 hover:border-amber-500/40 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]";

/** One titled group of settings. Every tab is built from these so they look alike. */
export function SettingsSection({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-line pb-5 last:border-0 last:pb-0 dark:border-white/[0.07]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-heading text-[15px] font-semibold text-stone-900 dark:text-zinc-50">{title}</h3>
          {description && (
            <p className="mt-0.5 font-khmer text-[12.5px] leading-relaxed text-stone-600 dark:text-zinc-400">
              {description}
            </p>
          )}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export { cn };
