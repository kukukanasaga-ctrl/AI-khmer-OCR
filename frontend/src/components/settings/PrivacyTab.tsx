import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Check, Download, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { resetChat } from "../../features/chat/chatSlice";
import { clearAllConversations } from "../../features/conversations/conversationsSlice";
import type { RootState } from "../../store";
import { fmt } from "../../lib/route";
import { useTranslation } from "../../i18n/useTranslation";
import { CARD_SURFACE } from "./SettingsSection";

/** What's stored where, and deleting the conversations kept in this browser. */
export function PrivacyTab() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const conversations = useSelector((s: RootState) => s.conversations.list);
  const count = conversations.length;
  const [confirming, setConfirming] = useState(false);

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      conversations,
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = "sastra-conversations.json";
    const anchor = document.createElement("a");
    try {
      if (typeof URL.createObjectURL === "function") {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      } else {
        anchor.href = `data:application/json;charset=utf-8,${encodeURIComponent(json)}`;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      }
      toast.success("Chats exported");
    } catch {
      toast.error("Could not export chats");
    }
  };

  const handleClear = () => {
    dispatch(resetChat());
    dispatch(clearAllConversations());
    setConfirming(false);
    toast.success(t.settings.prefs.cleared);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <section className={CARD_SURFACE}>
        <h3 className="font-heading text-[15px] font-semibold text-stone-900 dark:text-zinc-50">
          {t.settings.prefs.localTitle}
        </h3>
        <p className="mt-1.5 font-khmer text-[13px] leading-relaxed text-stone-600 dark:text-zinc-400">
          {t.settings.prefs.localBody}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-[13px] font-semibold text-stone-700 transition-colors hover:border-amber-300/80 hover:bg-[#FBF6EC] hover:text-[#b45309] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.07] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.settings.prefs.exportChats}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={count === 0 || confirming}
            className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t.settings.prefs.clearAll}
            {count > 0 && <> <span className="tabular-nums">({count})</span></>}
          </button>
        </div>

        {confirming && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-500/30 dark:bg-rose-950/30"
          >
            <p className="font-khmer text-[13px] leading-relaxed text-rose-700 dark:text-rose-200">
              {fmt(t.settings.prefs.confirmClearCount, { n: count })}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="rounded-full bg-rose-600 px-4 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
              >
                {t.settings.prefs.confirmYes}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full border border-black/10 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-stone-700 transition-colors hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 cursor-pointer"
              >
                {t.settings.prefs.cancel}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={CARD_SURFACE}>
        <h3 className="font-heading text-[15px] font-semibold text-stone-900 dark:text-zinc-50">
          {t.settings.prefs.serverTitle}
        </h3>
        <ul className="mt-4 space-y-3">
          {[t.settings.prefs.serverBulletMessages, t.settings.prefs.serverBulletDocuments].map((line) => (
            <li key={line} className="flex items-start gap-3">
              <span
                className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FBF6EC] text-[#d97706] dark:bg-amber-500/10 dark:text-amber-400"
                aria-hidden="true"
              >
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </span>
              <span className="font-khmer text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300">
                {line}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
