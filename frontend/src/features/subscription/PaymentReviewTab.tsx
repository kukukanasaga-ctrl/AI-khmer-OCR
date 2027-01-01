import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { Check, Download, Eye, ImagePlus, Send, X } from "lucide-react";

import { API_BASE, authHeaders, downloadAuthenticated } from "../../config/api";
import {
  useGetManualPaymentsQuery,
  useGetPaymentQrStatusQuery,
  useConfigureTelegramWebhookMutation,
  useReviewManualPaymentMutation,
  useUploadPaymentQrMutation,
  type PaymentFilter,
} from "./adminPaymentsApi";

function formatDate(timestamp: number | null) {
  return timestamp
    ? new Date(timestamp * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "—";
}

function dateFilter(fromDate: string, toDate: string, status: string): PaymentFilter {
  const from = fromDate ? Date.parse(`${fromDate}T00:00:00Z`) / 1000 : undefined;
  const to = toDate ? (Date.parse(`${toDate}T00:00:00Z`) + 86_400_000) / 1000 : undefined;
  return {
    ...(status !== "all" ? { status } : {}),
    ...(Number.isFinite(from) ? { from_ts: from } : {}),
    ...(Number.isFinite(to) ? { to_ts: to } : {}),
  };
}

export default function PaymentReviewTab() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [status, setStatus] = useState("pending");
  const [offset, setOffset] = useState(0);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
  const filter = useMemo(
    () => ({ ...dateFilter(fromDate, toDate, status), limit: 100, offset }),
    [fromDate, toDate, status, offset],
  );
  const { data: payments = [], isLoading, isError, refetch } = useGetManualPaymentsQuery(filter);
  const { data: qrStatus } = useGetPaymentQrStatusQuery();
  const [uploadQr, { isLoading: isUploadingQr }] = useUploadPaymentQrMutation();
  const [reviewPayment, { isLoading: isReviewing }] = useReviewManualPaymentMutation();
  const [configureWebhook, { isLoading: isConfiguringWebhook }] = useConfigureTelegramWebhookMutation();
  const [webhookEnabled, setWebhookEnabled] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const viewScreenshot = async (id: string) => {
    if (preview) URL.revokeObjectURL(preview.url);
    try {
      const response = await fetch(`${API_BASE}/api/admin/payments/${id}/screenshot`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error(`Could not load screenshot (${response.status}).`);
      setPreview({ id, url: URL.createObjectURL(await response.blob()) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load payment screenshot.");
    }
  };

  const handleQrUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      await uploadQr(file).unwrap();
      toast.success("Pro payment QR updated.");
    } catch (error) {
      const detail = (error as { data?: { detail?: string } }).data?.detail;
      toast.error(detail || "Could not save the QR image.");
    }
  };

  const handleConfigureWebhook = async () => {
    try {
      await configureWebhook().unwrap();
      setWebhookEnabled(true);
      toast.success("Telegram approval buttons are enabled.");
    } catch (error) {
      const detail = (error as { data?: { detail?: string } }).data?.detail;
      toast.error(detail || "Could not configure the Telegram webhook.");
    }
  };

  const handleReview = async (id: string, decision: "approved" | "rejected") => {
    try {
      await reviewPayment({ id, decision, note: (reviewNotes[id] ?? "").trim() }).unwrap();
      setReviewNotes((current) => ({ ...current, [id]: "" }));
      toast.success(decision === "approved" ? "Payment approved; Pro is now active." : "Payment rejected.");
    } catch (error) {
      const detail = (error as { data?: { detail?: string } }).data?.detail;
      toast.error(detail || "Could not update this payment. Refresh and try again.");
    }
  };

  const exportCsv = async () => {
    const params = new URLSearchParams();
    if (filter.status) params.set("status", filter.status);
    if (filter.from_ts !== undefined) params.set("from_ts", String(filter.from_ts));
    if (filter.to_ts !== undefined) params.set("to_ts", String(filter.to_ts));
    try {
      await downloadAuthenticated(`/api/admin/payments/export.csv?${params.toString()}`, "sastra-payments.csv");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export payment records.");
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-5 dark:border-white/10 dark:bg-surface sm:p-6">
        <h2 className="font-heading text-base font-bold text-stone-900 dark:text-zinc-50">Pro payment QR</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-zinc-400">
          Upload the exact KHQR image users should scan. This image is stored in the database.
        </p>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-500/40 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10">
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          {isUploadingQr ? "Uploading…" : qrStatus?.pro ? "Replace Pro QR image" : "Upload Pro QR image"}
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            disabled={isUploadingQr}
            onChange={(event) => {
              void handleQrUpload(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
        {qrStatus && !qrStatus.pro && (
          <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">No Pro QR is configured yet; users cannot start payment.</p>
        )}
        {qrStatus && !qrStatus.telegram_configured && (
          <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
            Add TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID, and TELEGRAM_WEBHOOK_SECRET to the backend environment to enable Telegram approval.
          </p>
        )}
        {qrStatus?.telegram_configured && !qrStatus.telegram_setup_available && (
          <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
            Telegram approval needs a valid HTTPS BACKEND_PUBLIC_URL and TELEGRAM_WEBHOOK_SECRET. For a group chat, configure TELEGRAM_ADMIN_USER_IDS as a comma-separated allowlist.
          </p>
        )}
        {qrStatus?.telegram_setup_available && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => void handleConfigureWebhook()}
              disabled={isConfiguringWebhook}
              className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {isConfiguringWebhook
                ? "Configuring Telegram…"
                : webhookEnabled
                  ? "Refresh Telegram approval buttons"
                  : "Enable Telegram approval buttons"}
            </button>
            <p className="mt-2 text-xs text-stone-500 dark:text-zinc-400">
              Configure this once before the next payment. The bot will add Approve and Reject buttons to new payment proofs.
            </p>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-black/[0.08] bg-white p-5 dark:border-white/10 dark:bg-surface sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold text-stone-900 dark:text-zinc-50">Payment submissions</h2>
            <p className="mt-1 text-sm text-stone-600 dark:text-zinc-400">Review proofs before activating a subscription.</p>
          </div>
          <button type="button" onClick={() => void exportCsv()} className="inline-flex items-center gap-2 rounded-full border border-black/10 px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-black/[0.03] dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/[0.05]">
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-stone-600 dark:text-zinc-400">
            From
            <input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setOffset(0); }} className="mt-1 block w-full rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-sm text-stone-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100" />
          </label>
          <label className="text-xs font-medium text-stone-600 dark:text-zinc-400">
            Through
            <input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setOffset(0); }} className="mt-1 block w-full rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-sm text-stone-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100" />
          </label>
          <label className="text-xs font-medium text-stone-600 dark:text-zinc-400">
            Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0); }} className="mt-1 block w-full rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-sm text-stone-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100">
              <option value="pending">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All statuses</option>
            </select>
          </label>
        </div>

        {isLoading && <p className="py-8 text-center text-sm text-stone-500">Loading payment submissions…</p>}
        {isError && (
          <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            Could not load payment records. <button type="button" onClick={() => void refetch()} className="font-semibold underline">Try again</button>
          </div>
        )}
        {!isLoading && !isError && payments.length === 0 && (
          <p className="py-8 text-center text-sm text-stone-500 dark:text-zinc-400">No payment submissions match these filters.</p>
        )}

        <div className="mt-4 space-y-3">
          {payments.map((payment) => (
            <article key={payment.id} className="rounded-xl border border-black/[0.08] p-4 dark:border-white/10">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900 dark:text-zinc-100">{payment.user_name || payment.user_email || payment.user_id}</p>
                  <p className="mt-0.5 break-all text-xs text-stone-500 dark:text-zinc-400">{payment.user_email} · {payment.plan_id} · ${payment.amount.toFixed(2)} {payment.currency}</p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">Submitted {formatDate(payment.created_at)}{payment.reference ? ` · Ref: ${payment.reference}` : ""}</p>
                  {payment.review_note && <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">Review note: {payment.review_note}</p>}
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === "pending" ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200" : payment.status === "approved" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200" : "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-200"}`}>
                  {payment.status}
                </span>
              </div>
              {payment.status === "pending" && (
                <label className="mt-3 block text-xs font-medium text-stone-600 dark:text-zinc-400">
                  Review note <span className="font-normal">(optional; included if rejected)</span>
                  <textarea
                    value={reviewNotes[payment.id] ?? ""}
                    onChange={(event) => setReviewNotes((current) => ({
                      ...current,
                      [payment.id]: event.target.value.slice(0, 500),
                    }))}
                    rows={2}
                    className="mt-1 block w-full resize-y rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100"
                  />
                </label>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => void viewScreenshot(payment.id)} className="inline-flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:border-white/10 dark:text-zinc-200">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View proof
                </button>
                {payment.status === "pending" && (
                  <>
                    <button type="button" disabled={isReviewing} onClick={() => void handleReview(payment.id, "approved")} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                    </button>
                    <button type="button" disabled={isReviewing} onClick={() => void handleReview(payment.id, "rejected")} className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> Reject
                    </button>
                  </>
                )}
              </div>
              {preview?.id === payment.id && (
                <div className="relative mt-4 rounded-xl bg-stone-50 p-3 dark:bg-white/[0.04]">
                  <button type="button" aria-label="Close screenshot preview" onClick={() => setPreview(null)} className="absolute right-2 top-2 rounded-full bg-white p-1.5 shadow dark:bg-zinc-800">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <img src={preview.url} alt={`Payment screenshot submitted by ${payment.user_email}`} className="mx-auto max-h-96 max-w-full rounded-lg object-contain" />
                </div>
              )}
            </article>
          ))}
        </div>
        {payments.length > 0 && (
          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-stone-500 dark:text-zinc-400">
            <span>Showing {offset + 1}–{offset + payments.length}</span>
            <div className="flex gap-2">
              <button type="button" disabled={offset === 0 || isLoading} onClick={() => setOffset(Math.max(0, offset - 100))} className="rounded-full border border-black/10 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-white/10">Previous</button>
              <button type="button" disabled={payments.length < 100 || isLoading} onClick={() => setOffset(offset + 100)} className="rounded-full border border-black/10 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-white/10">Next</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
