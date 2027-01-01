import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Check, Info, ShieldCheck } from "lucide-react";

import type { RootState } from "../../store";
import { updateUserProfile } from "../auth/authSlice";
import {
  useCreateCheckoutMutation,
  useGetPlansQuery,
  useGetStatusQuery,
  useVerifyPaymentMutation,
  type Plan,
} from "./subscriptionApi";
import { cn } from "../../lib/utils";

/** The PayWay order id saved before the buyer leaves for the checkout page. */
const PENDING_PAYMENT_KEY = "sastra_pending_payment";

function readPendingPayment(): string | null {
  try {
    return localStorage.getItem(PENDING_PAYMENT_KEY);
  } catch {
    return null;
  }
}

function clearPendingPayment() {
  try {
    localStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch {
    /* storage can be unavailable in private mode */
  }
}

/** Post the server-signed fields to PayWay, which opens its hosted checkout page. */
function submitToPayway(actionUrl: string, fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = actionUrl;
  form.style.display = "none";
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
  form.remove();
}

const FALLBACK_PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    currency: "USD",
    interval: "month",
    features: ["Chat", "Learning", "News"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 9,
    currency: "USD",
    interval: "month",
    features: ["Everything in Free", "Documents workspace", "Priority support"],
  },
  {
    id: "team",
    name: "Team",
    price: 29,
    currency: "USD",
    interval: "month",
    features: ["Everything in Pro", "Shared folders", "Admin controls"],
  },
];

export default function SubscriptionPage({ embedded = false }: { embedded?: boolean }) {
  const dispatch = useDispatch();
  const user = useSelector((s: RootState) => s.auth.user);
  const { data: plansData } = useGetPlansQuery();
  const { data: status } = useGetStatusQuery();
  const [createCheckout] = useCreateCheckoutMutation();
  const [verifyPayment] = useVerifyPaymentMutation();
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const verifyStarted = useRef(false);

  const paymentsEnabled = plansData?.payments_enabled === true;
  const isPaid = status?.status === "active" || user?.subscription_status === "active";
  const currentPlanId = status?.plan ?? user?.plan ?? "free";

  const plans =
    plansData?.plans && plansData.plans.length > 0 ? plansData.plans : FALLBACK_PLANS;

  // Back from the PayWay checkout page: ask the server to confirm the payment.
  useEffect(() => {
    if (verifyStarted.current) return;
    const tranId = readPendingPayment();
    if (!tranId) return;
    verifyStarted.current = true;
    verifyPayment({ tran_id: tranId })
      .unwrap()
      .then((res) => {
        if (res.status === "paid") {
          dispatch(
            updateUserProfile({
              plan: res.subscription.plan,
              subscription_status: res.subscription.status,
              subscription_expires_at: res.subscription.expires_at,
            }),
          );
          clearPendingPayment();
          toast.success("Payment received. Your plan is active.");
        } else if (res.status === "failed") {
          clearPendingPayment();
          toast.error("The payment was not completed.");
        }
      })
      .catch(() => {
        // Keep the order id so a later visit can check it again.
        verifyStarted.current = false;
      });
  }, [dispatch, verifyPayment]);

  const handleSubscribe = async (planId: string) => {
    if (!paymentsEnabled) {
      toast("Payments are not enabled yet.", { icon: "ℹ️" });
      return;
    }
    if (busyPlan) return;
    setBusyPlan(planId);
    try {
      const res = await createCheckout({ plan_id: planId }).unwrap();
      try {
        localStorage.setItem(PENDING_PAYMENT_KEY, res.tran_id);
      } catch {
        /* storage can be unavailable in private mode */
      }
      submitToPayway(res.action_url, res.fields);
    } catch (err) {
      setBusyPlan(null);
      const detail = (err as { data?: { detail?: string } })?.data?.detail;
      toast.error(detail || "Could not start the payment. Please try again.");
    }
  };

  const content = (
    <>
      <div className="mb-6 text-left">
        <h2 className="font-heading text-xl font-bold text-stone-900 dark:text-zinc-50 sm:text-2xl">
          Unlock your Document Workspace with Sastra AI
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
          Choose a plan that fits your workflow. Upgrade, downgrade, or cancel anytime.
        </p>
        {isPaid && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Active plan: {currentPlanId}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isFree = plan.id === "free";
          const isPro = plan.id === "pro";
          const isCurrent = isPaid ? currentPlanId === plan.id : isFree;
          const showPopular = isPro;
          const ctaLabel = isCurrent && !isFree
            ? "Current Plan"
            : isFree
              ? isCurrent
                ? "Current Plan"
                : "Choose Free"
              : isPro
                ? "Upgrade to Pro →"
                : plan.id === "team"
                  ? "Contact Sales"
                  : `Choose ${plan.name}`;

          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex h-full flex-col rounded-2xl border p-5 transition-all duration-200",
                isPro
                  ? "border-amber-300/80 bg-[#FBF6EC] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-amber-500/40 dark:bg-amber-500/10"
                  : "border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] dark:border-white/10 dark:bg-surface",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-heading text-base font-bold text-stone-900 dark:text-zinc-50">
                  {plan.name}
                </h3>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {isCurrent && (
                    <span className="rounded-full border border-black/10 bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-stone-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300">
                      Current Plan
                    </span>
                  )}
                  {showPopular && (
                    <span className="rounded-full border border-amber-300/80 bg-[#d97706] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      Most Popular
                    </span>
                  )}
                </div>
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

              <div className="my-4 h-px bg-black/[0.06] dark:bg-white/10" />

              <ul className="flex-1 space-y-2.5 text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d97706] dark:text-amber-400"
                      strokeWidth={2.75}
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={!(isPro && !isCurrent && paymentsEnabled) || busyPlan !== null}
                onClick={() => handleSubscribe(plan.id)}
                className={cn(
                  "mt-6 flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-100",
                  isPro
                    ? "amber-cta"
                    : isFree
                      ? "border border-black/10 bg-stone-100 text-stone-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400"
                      : "border border-amber-300/80 bg-white text-[#b45309] dark:border-amber-500/40 dark:bg-transparent dark:text-amber-300",
                )}
              >
                <span>{busyPlan === plan.id ? "Opening ABA PayWay…" : ctaLabel}</span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200/80 bg-[#FBF6EC] p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706] dark:text-amber-400" aria-hidden="true" />
        <p className="text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300">
          {paymentsEnabled
            ? "You will pay on ABA PayWay. Use a card, ABA PAY, or KHQR. The plan starts as soon as the payment is confirmed."
            : "Payments are not enabled yet. Subscriptions cannot be purchased at this time."}
        </p>
      </div>
    </>
  );

  if (embedded) {
    return <div className="animate-fade-in">{content}</div>;
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-basalt px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">{content}</div>
    </div>
  );
}
