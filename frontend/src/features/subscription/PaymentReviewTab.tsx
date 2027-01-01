import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  Database,
  Download,
  Eye,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  X,
} from "lucide-react";

import { API_BASE, authHeaders, downloadAuthenticated } from "../../config/api";
import { useLazyGetManualPaymentQrQuery } from "./subscriptionApi";
import {
  useGetManualPaymentsQuery,
  useGetPaymentQrStatusQuery,
  useConfigureTelegramWebhookMutation,
  useReviewManualPaymentMutation,
  useUploadPaymentQrMutation,
  type PaymentCounts,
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

export default function PaymentReviewTab({ counts }: { counts?: PaymentCounts }) {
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
  const [loadPaymentQr, { currentData: qrData, isFetching: isLoadingQr, isError: isQrError }] =
    useLazyGetManualPaymentQrQuery();
  const [uploadQr, { isLoading: isUploadingQr }] = useUploadPaymentQrMutation();
  const [reviewPayment, { isLoading: isReviewing }] = useReviewManualPaymentMutation();
  const [configureWebhook, { isLoading: isConfiguringWebhook }] = useConfigureTelegramWebhookMutation();
  const [webhookEnabled, setWebhookEnabled] = useState(false);

  useEffect(() => {
    if (qrStatus?.pro) {
      void loadPaymentQr({ plan_id: "pro" }, true);
    }
  }, [qrStatus?.pro, loadPaymentQr]);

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
      void loadPaymentQr({ plan_id: "pro" }, false);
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
      const result = await reviewPayment({ id, decision, note: (reviewNotes[id] ?? "").trim() }).unwrap();
      setReviewNotes((current) => ({ ...current, [id]: "" }));
      toast.success(decision === "approved" ? "Payment approved; Pro is now active." : "Payment rejected.");
      if (result.email_status !== "sent") {
        toast.error(
          result.email_status === "not_configured"
            ? "Decision saved and in-app notification sent, but email is not configured. Set up SMTP on the backend."
            : "Decision saved and in-app notification sent, but email delivery failed. Check backend logs and SMTP settings.",
        );
      }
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

  const statusTabs = [
    { value: "pending", label: "Pending review", count: counts?.pending },
    { value: "approved", label: "Approved", count: counts?.approved },
    { value: "rejected", label: "Rejected", count: counts?.rejected },
    { value: "all", label: "All records", count: counts?.all },
  ];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line-strong/60 bg-panel/70 p-5 shadow-sm sm:p-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-base font-bold text-foreground">Pro payment QR</h2>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${qrStatus?.pro ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-800 dark:text-amber-300"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${qrStatus?.pro ? "bg-emerald-500" : "bg-amber-500"}`} />
                {qrStatus?.pro ? "Active in DB" : "QR not configured"}
              </span>
            </div>
            <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
              Upload the exact KHQR image users should scan during Pro checkout. Replacing this image updates it immediately.
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 shadow-sm transition hover:bg-amber-400 focus-within:ring-2 focus-within:ring-amber-400/60">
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
          </div>

          <div className="flex min-h-28 items-center gap-3.5 rounded-xl border border-line-strong/60 bg-surface/70 p-3">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white p-1.5">
              {qrData?.data_url ? (
                <img src={qrData.data_url} alt="Configured Pro KHQR payment code" className="h-full w-full object-contain" />
              ) : isLoadingQr ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading saved QR code" />
              ) : (
                <Database className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">Pro KHQR image</p>
              <p className="mt-1 text-xs text-muted-foreground">Stored in database</p>
              {qrStatus?.pro && !isQrError && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Ready to scan
                </p>
              )}
              {isQrError && (
                <p className="mt-2 text-xs text-red-700 dark:text-red-300">Could not load the saved QR preview.</p>
              )}
            </div>
          </div>
        </div>

        {!qrStatus?.pro && (
          <p className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            No Pro QR is configured yet; users cannot start payment.
          </p>
        )}

        <div className="mt-5 flex flex-col gap-4 border-t border-line-strong/50 pt-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sky-500">
              <Send className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground">Telegram approval buttons</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Configure once before the next payment. Approve and Reject buttons will be attached to new proof alerts.
              </p>
            </div>
          </div>
          {qrStatus?.telegram_setup_available && (
            <button
              type="button"
              onClick={() => void handleConfigureWebhook()}
              disabled={isConfiguringWebhook}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-500/40 px-3.5 py-2.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-500/10 disabled:opacity-50 dark:text-amber-300"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {isConfiguringWebhook
                ? "Configuring Telegram…"
                : webhookEnabled
                  ? "Refresh approval buttons"
                  : "Enable Telegram approval buttons"}
            </button>
          )}
        </div>
        {qrStatus && !qrStatus.telegram_configured && (
          <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
            Add TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID, and TELEGRAM_WEBHOOK_SECRET to the backend environment to enable Telegram approval.
          </p>
        )}
        {qrStatus?.telegram_configured && !qrStatus.telegram_setup_available && (
          <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
            Telegram approval needs a valid HTTPS BACKEND_PUBLIC_URL and TELEGRAM_WEBHOOK_SECRET. For a group chat, configure TELEGRAM_ADMIN_USER_IDS as a comma-separated allowlist.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-line-strong/60 bg-panel/70 p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold text-foreground">Payment submissions</h2>
            <p className="mt-1 text-sm text-muted-foreground">Review proofs before activating a subscription.</p>
          </div>
          <button
            type="button"
            onClick={() => void exportCsv()}
            className="inline-flex items-center gap-2 rounded-lg border border-line-strong px-3.5 py-2 text-sm font-semibold text-foreground transition hover:border-amber-500/50 hover:bg-surface"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-line-strong/60 bg-surface/50 p-1 sm:grid-cols-4" role="group" aria-label="Filter payment submissions by status">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-label={`${tab.label} (${tab.count ?? "loading"})`}
              aria-pressed={status === tab.value}
              onClick={() => {
                setStatus(tab.value);
                setOffset(0);
              }}
              className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition sm:text-sm ${status === tab.value ? "bg-amber-500/15 text-amber-800 shadow-sm dark:text-amber-200" : "text-muted-foreground hover:bg-surface hover:text-foreground"}`}
            >
              {tab.label}
              <span className={`text-[11px] ${status === tab.value ? "font-semibold" : "text-muted-foreground"}`}>
                {tab.count ?? "—"}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2.5">
          <label className="min-w-[9rem] flex-1 text-xs font-medium text-muted-foreground">
            From
            <input
              type="date"
              value={fromDate}
              onChange={(event) => { setFromDate(event.target.value); setOffset(0); }}
              className="mt-1.5 block w-full rounded-lg border border-line-strong/70 bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15"
            />
          </label>
          <label className="min-w-[9rem] flex-1 text-xs font-medium text-muted-foreground">
            Through
            <input
              type="date"
              value={toDate}
              onChange={(event) => { setToDate(event.target.value); setOffset(0); }}
              className="mt-1.5 block w-full rounded-lg border border-line-strong/70 bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15"
            />
          </label>
          <button
            type="button"
            onClick={() => { setFromDate(""); setToDate(""); setOffset(0); }}
            disabled={!fromDate && !toDate}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-medium text-foreground transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        {isError && (
          <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4 text-sm text-red-700 dark:text-red-300">
            Could not load payment records.{" "}
            <button type="button" onClick={() => void refetch()} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}
        {isLoading && (
          <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-line border-dashed px-4 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading payment submissions…
          </div>
        )}
        {!isLoading && !isError && payments.length === 0 && (
          <div className="mt-5 flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-line-strong/70 bg-surface/30 px-5 py-8 text-center">
            <ClipboardCheck className="h-7 w-7 text-muted-foreground/70" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">No payment submissions match these filters</h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
              When users submit KHQR payment receipts for Pro activation, they will appear here.
            </p>
          </div>
        )}

        {!isError && payments.length > 0 && (
          <div className="mt-5 space-y-3">
            {payments.map((payment) => (
              <article key={payment.id} className="rounded-xl border border-line-strong/50 bg-surface/45 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{payment.user_name || payment.user_email || payment.user_id}</p>
                    <p className="mt-0.5 break-all text-xs text-muted-foreground">
                      {payment.user_email} · {payment.plan_id} · ${payment.amount.toFixed(2)} {payment.currency}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      Submitted {formatDate(payment.created_at)}{payment.reference ? ` · Ref: ${payment.reference}` : ""}
                    </p>
                    {payment.review_note && (
                      <p className="mt-1 text-xs text-muted-foreground">Review note: {payment.review_note}</p>
                    )}
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === "pending" ? "bg-amber-500/15 text-amber-800 dark:text-amber-200" : payment.status === "approved" ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "bg-red-500/15 text-red-800 dark:text-red-200"}`}>
                    {payment.status}
                  </span>
                </div>
                {payment.status === "pending" && (
                  <label className="mt-3 block text-xs font-medium text-muted-foreground">
                    Review note <span className="font-normal">(optional; included if rejected)</span>
                    <textarea
                      value={reviewNotes[payment.id] ?? ""}
                      onChange={(event) => setReviewNotes((current) => ({
                        ...current,
                        [payment.id]: event.target.value.slice(0, 500),
                      }))}
                      rows={2}
                      className="mt-1.5 block w-full resize-y rounded-lg border border-line-strong/70 bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15"
                    />
                  </label>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void viewScreenshot(payment.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-amber-500/40"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    View proof
                  </button>
                  {payment.status === "pending" && (
                    <>
                      <button
                        type="button"
                        disabled={isReviewing}
                        onClick={() => void handleReview(payment.id, "approved")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={isReviewing}
                        onClick={() => void handleReview(payment.id, "rejected")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
                {preview?.id === payment.id && (
                  <div className="relative mt-4 rounded-xl bg-panel p-3">
                    <button
                      type="button"
                      aria-label="Close screenshot preview"
                      onClick={() => setPreview(null)}
                      className="absolute right-2 top-2 rounded-full bg-surface p-1.5 shadow"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <img
                      src={preview.url}
                      alt={`Payment screenshot submitted by ${payment.user_email}`}
                      className="mx-auto max-h-96 max-w-full rounded-lg object-contain"
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {payments.length > 0 && (
          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>Showing {offset + 1}–{offset + payments.length}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0 || isLoading}
                onClick={() => setOffset(Math.max(0, offset - 100))}
                className="rounded-lg border border-line-strong px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={payments.length < 100 || isLoading}
                onClick={() => setOffset(offset + 100)}
                className="rounded-lg border border-line-strong px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
