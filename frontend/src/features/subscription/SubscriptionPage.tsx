import { useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { CreditCard, ShieldCheck, Sparkles } from "lucide-react";


import type { RootState } from "../../store";
import { useGetPlansQuery, useGetStatusQuery } from "./subscriptionApi";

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

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-basalt px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-700/15 text-amber-700 dark:text-gold">
            <CreditCard className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-stone-900 dark:text-stone-100">
            Subscription plans
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            Choose a plan to unlock the Documents workspace. You can cancel any time.
          </p>
          {isPaid && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active plan: {status?.plan ?? user?.plan ?? "pro"}
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const active = (status?.plan ?? user?.plan) === plan.id && isPaid;
            const chosen = selected === plan.id;
            return (
              <div
                key={plan.id}
                onClick={() => setSelected(plan.id)}
                className={`cursor-pointer rounded-2xl border p-5 transition-all ${
                  chosen
                    ? "border-amber-700 bg-surface shadow-lg dark:border-gold"
                    : "border-line bg-surface/60 hover:border-gold/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-bold text-stone-900 dark:text-stone-100">
                    {plan.name}
                  </h2>
                  {plan.id !== "free" && (
                    <Sparkles className="h-4 w-4 text-amber-700 dark:text-gold" />
                  )}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-stone-900 dark:text-stone-100">
                    ${plan.price}
                  </span>
                  <span className="text-sm text-stone-500 dark:text-stone-400">/{plan.interval}</span>
                </div>
                <ul className="mt-4 space-y-2 text-sm text-stone-700 dark:text-stone-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <span className="mt-0.5 text-amber-700 dark:text-gold">✓</span>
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
                  className={`mt-5 w-full rounded-lg py-2 text-sm font-semibold transition-colors cursor-not-allowed disabled:opacity-50 ${
                    active
                      ? "bg-emerald-600 text-white"
                      : plan.id === "free"
                      ? "bg-stone-200 text-stone-800 dark:bg-raised dark:text-stone-100"
                      : "bg-amber-700 text-white"
                  }`}
                >
                  {active ? "Current plan" : "Unavailable"}
                </button>
              </div>
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs text-stone-500 dark:text-stone-400">
          Payments are not enabled yet. Subscriptions cannot be purchased at this time.
        </p>
      </div>
    </div>
  );
}
