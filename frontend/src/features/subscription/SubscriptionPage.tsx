import { useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import {
  ArrowRight,
  Check,
  CreditCard,
  Info,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

import type { RootState } from "../../store";
import { useGetPlansQuery, useGetStatusQuery } from "./subscriptionApi";
import { cn } from "../../lib/utils";

const PLAN_ICONS: Record<string, typeof Sparkles> = {
  free: MessageSquare,
  pro: Sparkles,
  team: Users,
};

export default function SubscriptionPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const { data: plansData } = useGetPlansQuery();
  const { data: status } = useGetStatusQuery();
  const [selected, setSelected] = useState<string>("pro");

  const isPaid = status?.status === "active" || user?.subscription_status === "active";

  const handleSubscribe = async (_planId: string) => {
    toast("Payment processing is not available yet.", { icon: "ℹ️" });
  };

  const plans = plansData?.plans ?? [];
  const currentPlanId = status?.plan ?? user?.plan;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-basalt px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        {/* ── Header ── */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/25 to-amber-700/10 text-amber-500 shadow-[0_0_24px_-6px_rgba(245,158,11,0.65)] dark:text-amber-400">
            <CreditCard className="h-5 w-5" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
            Subscription plans
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold text-stone-900 dark:text-zinc-50 sm:text-[28px]">
            Unlock your Document Workspace with Sastra AI
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
            Choose a plan that fits your workflow. Upgrade, downgrade, or cancel anytime.
          </p>
          {isPaid && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active plan: {status?.plan ?? user?.plan ?? "pro"}
            </div>
          )}
        </div>

        {/* ── Plan cards ── */}
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const active = currentPlanId === plan.id && isPaid;
            const chosen = selected === plan.id;
            const popular = plan.id === "pro";
            const Icon = PLAN_ICONS[plan.id] ?? Sparkles;
            const ctaLabel = active
              ? "Current plan"
              : plan.id === "free"
              ? "Get started"
              : plan.id === "pro"
              ? "Upgrade to Pro"
              : "Contact Sales";
            return (
              <div
                key={plan.id}
                onClick={() => setSelected(plan.id)}
                className={cn(
                  "relative flex cursor-pointer flex-col rounded-2xl border p-5 backdrop-blur-md transition-all duration-200",
                  "bg-[rgb(var(--sa-glass)/0.7)]",
                  chosen
                    ? "border-amber-500/50 shadow-[0_0_0_1px_rgba(245,158,11,0.35),0_20px_50px_-20px_rgba(245,158,11,0.45)]"
                    : "border-black/10 hover:border-amber-500/40 dark:border-white/10",
                )}
              >
                {popular && (
                  <span className="absolute right-4 top-4 rounded-full border border-amber-400/50 bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-2.5 py-0.5 text-[10px] font-bold text-[#1a1204] shadow-[0_4px_14px_-4px_rgba(245,158,11,0.8)]">
                    Most Popular
                  </span>
                )}

                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                      popular
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : "border-line bg-surface text-stone-500 dark:border-white/10 dark:text-zinc-400",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <h2 className="font-heading text-lg font-bold text-stone-900 dark:text-zinc-50">
                    {plan.name}
                  </h2>
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-bold tracking-tight text-stone-900 dark:text-zinc-50">
                    ${plan.price}
                  </span>
                  <span className="text-sm text-stone-500 dark:text-zinc-400">
                    /{plan.interval}
                    {plan.id === "team" ? " per user" : ""}
                  </span>
                </div>

                <div className="my-4 h-px bg-gradient-to-r from-amber-500/30 via-line to-transparent dark:via-white/10" />

                <ul className="flex-1 space-y-2.5 text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                        strokeWidth={2.75}
                        aria-hidden="true"
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={true}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSubscribe(plan.id);
                  }}
                  className={cn(
                    "mt-6 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-semibold transition-colors cursor-not-allowed disabled:opacity-100",
                    active
                      ? "border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : popular
                      ? "amber-cta opacity-90"
                      : plan.id === "free"
                      ? "border border-line bg-raised/70 text-stone-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                      : "border border-amber-500/45 bg-amber-500/[0.06] text-amber-700 dark:text-amber-300",
                  )}
                >
                  {ctaLabel}
                  {popular && !active && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* ── Status notice ── */}
        <div className="mt-6 flex justify-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/50 px-4 py-1.5 text-xs text-stone-600 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400">
            <Info className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            Payments are not enabled yet. Subscriptions cannot be purchased at this time.
          </p>
        </div>
      </div>
    </div>
  );
}
