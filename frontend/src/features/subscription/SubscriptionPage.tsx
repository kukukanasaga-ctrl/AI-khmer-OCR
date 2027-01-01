import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Check, Clock3, Info, ShieldCheck, Upload, X } from "lucide-react";

import type { RootState } from "../../store";
import { updateUserProfile } from "../auth/authSlice";
import {
  useGetPlansQuery,
  useGetStatusQuery,
  useLazyGetManualPaymentQrQuery,
  useSubmitManualPaymentMutation,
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
  const { data: status } = useGetStatusQuery(undefined, {
    pollingInterval: user?.subscription_status === "active" ? 0 : 30_000,
    skipPollingIfUnfocused: true,
    refetchOnMountOrArgChange: true,
  });
  const [verifyPayment] = useVerifyPaymentMutation();
  const [getManualPaymentQr, { currentData: qrData, isFetching: isLoadingQr, error: qrError }] =
    useLazyGetManualPaymentQrQuery();
  const [submitManualPayment, { isLoading: isSubmitting }] = useSubmitManualPaymentMutation();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentStep, setPaymentStep] = useState<"qr" | "proof">("qr");
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [reference, setReference] = useState("");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const verifyStarted = useRef(false);

  const paymentsEnabled = plansData?.manual_payments_enabled === true;
  const isPaid = status?.status === "active" || user?.subscription_status === "active";
  const currentPlanId = status?.plan ?? user?.plan ?? "free";

  const plans =
    plansData?.plans && plansData.plans.length > 0 ? plansData.plans : FALLBACK_PLANS;

  useEffect(() => {
    if (
      status?.status === "active" &&
      user &&
      (user.subscription_status !== "active" || user.plan !== status.plan)
    ) {
      dispatch(updateUserProfile({
        plan: status.plan,
        subscription_status: status.status,
        subscription_expires_at: status.expires_at,
      }));
      toast.success("Your subscription is active.");
    }
  }, [dispatch, status?.expires_at, status?.plan, status?.status, user]);

  useEffect(() => {
    if (!paymentOpen || paymentStep !== "qr") return;
    const expiresAt = Date.now() + 120_000;
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setPaymentOpen(false);
        toast("The payment QR expired. Open it again when you're ready to pay.", { icon: "ℹ️" });
      }
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [paymentOpen, paymentStep]);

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
      toast("Manual payments are not configured yet.", { icon: "ℹ️" });
      return;
    }
    if (user?.role === "guest") {
      toast.error("Create a free account before submitting payment.");
      return;
    }
    if (paymentOpen || busyPlan) return;
    setBusyPlan(planId);
    try {
      await getManualPaymentQr({ plan_id: planId }).unwrap();
      setPaymentStep("qr");
      setSecondsLeft(120);
      setReference("");
      setProofFile(null);
      setPaymentOpen(true);
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail;
      toast.error(detail || "Could not load the payment QR. Please try again.");
    } finally {
      setBusyPlan(null);
    }
  };

  const handlePaymentProofSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!proofFile) {
      toast.error("Choose a screenshot of your payment first.");
      return;
    }
    try {
      const result = await submitManualPayment({
        plan_id: "pro",
        screenshot: proofFile,
        reference: reference.trim(),
      }).unwrap();
      setPaymentOpen(false);
      if (result.telegram_notified) {
        toast.success("Payment proof submitted. Please wait for admin approval.");
      } else {
        toast("Proof saved, but Telegram could not notify the admin. Please wait for approval.", {
          icon: "⚠️",
          duration: 6000,
        });
      }
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail;
      toast.error(detail || "Could not submit the payment proof. Please try again.");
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
                <span>{busyPlan === plan.id ? "Preparing payment QR…" : ctaLabel}</span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200/80 bg-[#FBF6EC] p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706] dark:text-amber-400" aria-hidden="true" />
        <p className="text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300">
          {paymentsEnabled
            ? "Pay by scanning the Pro KHQR, then submit your payment screenshot. An admin will review it before your plan is activated."
            : "Manual payments are not configured yet. Please try again later."}
        </p>
      </div>

      {paymentOpen && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-payment-title"
            className="relative my-auto w-full max-w-md rounded-3xl border border-black/10 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#18191d] sm:p-6"
          >
            <button
              type="button"
              onClick={() => setPaymentOpen(false)}
              aria-label="Close payment dialog"
              className="absolute right-4 top-4 rounded-full p-2 text-stone-500 transition hover:bg-black/5 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="pr-9">
              <h2 id="manual-payment-title" className="font-heading text-lg font-bold text-stone-900 dark:text-zinc-50">
                {paymentStep === "qr" ? "Pay for Sastra AI Pro" : "Submit payment proof"}
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-zinc-400">
                {paymentStep === "qr"
                  ? "Scan this KHQR and pay the exact amount shown."
                  : "Upload your payment screenshot so an admin can verify it."}
              </p>
            </div>

            {paymentStep === "qr" ? (
              <>
                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                  <Clock3 className="h-4 w-4" aria-hidden="true" />
                  <span aria-live="polite">QR closes in 0{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}</span>
                </div>
                <div className="mt-4 flex min-h-56 items-center justify-center overflow-hidden rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10">
                  {isLoadingQr && <p className="text-sm text-stone-500">Loading secure payment QR…</p>}
                  {!isLoadingQr && qrData?.data_url && (
                    <img src={qrData.data_url} alt="KHQR payment code for the Pro plan" className="max-h-72 w-auto max-w-full object-contain" />
                  )}
                  {!isLoadingQr && qrError && (
                    <p role="alert" className="text-center text-sm text-red-600">Could not load the payment QR. Close this dialog and try again.</p>
                  )}
                </div>
                <div className="mt-4 rounded-xl bg-stone-50 px-4 py-3 text-sm dark:bg-white/[0.04]">
                  <div className="flex justify-between gap-4 text-stone-600 dark:text-zinc-400">
                    <span>Plan</span><span className="font-semibold text-stone-900 dark:text-zinc-100">Pro · 1 month</span>
                  </div>
                  <div className="mt-2 flex justify-between gap-4 text-stone-600 dark:text-zinc-400">
                    <span>Amount</span><span className="font-bold text-stone-900 dark:text-zinc-100">$9.00 USD</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!qrData?.data_url || isLoadingQr}
                  onClick={() => setPaymentStep("proof")}
                  className="amber-cta mt-5 flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  I’ve paid
                </button>
              </>
            ) : (
              <form className="mt-5 space-y-4" onSubmit={handlePaymentProofSubmit}>
                <label className="block text-sm font-medium text-stone-800 dark:text-zinc-200">
                  Payment screenshot <span className="text-red-500">*</span>
                  <span className="mt-1.5 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-stone-300 px-4 py-5 text-center dark:border-white/20">
                    <Upload className="mb-2 h-5 w-5 text-stone-500" aria-hidden="true" />
                    <span className="text-xs text-stone-600 dark:text-zinc-400">
                      {proofFile ? proofFile.name : "Choose PNG, JPG, or WebP · max 5 MB"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      required
                      onChange={(event) => setProofFile(event.currentTarget.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </span>
                </label>
                <label className="block text-sm font-medium text-stone-800 dark:text-zinc-200">
                  Payment reference <span className="font-normal text-stone-500 dark:text-zinc-400">(optional)</span>
                  <input
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                    maxLength={128}
                    placeholder="Transaction ID or note"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100"
                  />
                </label>
                <p className="text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
                  Your subscription stays unchanged until an admin verifies your payment.
                </p>
                <button
                  type="submit"
                  disabled={!proofFile || isSubmitting}
                  className="amber-cta flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? "Submitting proof…" : "Submit for review"}
                </button>
              </form>
            )}
          </section>
        </div>,
        document.body,
      )}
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
