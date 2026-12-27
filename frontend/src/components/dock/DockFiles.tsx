import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Upload, FileText, Link2, Trash2, Check, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import {
  useListDocumentsQuery,
  useUploadDocumentMutation,
  useIngestUrlMutation,
  useDeleteDocumentMutation,
} from "../../features/chat/chatApi";
import { toggleDocumentSelected } from "../../features/documents/documentsSlice";
import type { RootState } from "../../store";
import { useTranslation } from "../../i18n/useTranslation";
import { cn } from "../../lib/utils";
import { fmt } from "../../lib/route";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * The Files tab of the dock: the documents a question can be grounded in. Same list and
 * actions as the old modal, laid out in a column instead of a dialog.
 */
export default function DockFiles() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { data: docs, refetch } = useListDocumentsQuery();
  const docsList = docs ?? [];
  const [uploadDoc, { isLoading: uploading }] = useUploadDocumentMutation();
  const [ingestUrl, { isLoading: ingesting }] = useIngestUrlMutation();
  const [deleteDoc] = useDeleteDocumentMutation();
  const selected = useSelector((s: RootState) => s.documents.selected);
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      try {
        await uploadDoc({ file: f, name: f.name }).unwrap();
        toast.success(`Added ${f.name}`);
      } catch {
        toast.error(`Failed to add ${f.name}`);
      }
    }
    refetch();
  }

  async function onIngestUrl() {
    const u = url.trim();
    if (!u) return;
    try {
      await ingestUrl({ url: u }).unwrap();
      toast.success("Added from URL");
      setUrl("");
      refetch();
    } catch {
      toast.error("Failed to ingest URL");
    }
  }

  async function onDelete(id: string) {
    try {
      await deleteDoc(id).unwrap();
      toast.success("Document removed");
      refetch();
    } catch {
      toast.error("Failed to delete");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-3 py-2 text-[13px] font-medium transition-colors hover:border-gold/50 hover:bg-raised disabled:opacity-60 cursor-pointer"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {t.documentsModal.upload}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.txt,.md,text/plain,application/pdf"
          multiple
          hidden
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="flex items-center gap-1.5">
          <Link2 className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void onIngestUrl();
            }}
            placeholder="https://example.com/doc"
            aria-label={t.dock.urlLabel}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] outline-none focus:border-gold/60"
          />
          <button
            type="button"
            onClick={() => void onIngestUrl()}
            disabled={ingesting || !url.trim()}
            className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-[13px] font-medium text-stone-600 transition-colors hover:border-gold/50 hover:text-stone-900 disabled:opacity-50 dark:text-stone-300 dark:hover:text-stone-100 cursor-pointer"
          >
            {ingesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t.dock.add}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
        {docsList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-stone-500 dark:text-stone-400">
            <FileText className="mb-2 h-7 w-7 opacity-50" />
            <p className="text-[13px]">{t.documentsModal.noDocs}</p>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {docsList.map((d) => {
              const isSel = selected.includes(d.id);
              return (
                <li
                  key={d.id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors",
                    isSel ? "border-gold/50 bg-gold/5" : "border-line bg-surface",
                  )}
                >
                  <FileText className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{d.name}</p>
                    <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                      {d.source_type} · {d.chunks} chunks · {formatBytes(d.size_bytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch(toggleDocumentSelected(d.id))}
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
                      isSel
                        ? "border-gold bg-gold/20 text-amber-800 dark:text-gold"
                        : "border-line text-stone-500 hover:border-gold/50 dark:text-stone-400",
                    )}
                    title={t.documentsModal.selectForChat}
                    aria-label={`${t.documentsModal.selectForChat}: ${d.name}`}
                    aria-pressed={isSel}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(d.id)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line text-stone-500 transition-colors hover:border-rose-500/50 hover:text-rose-500 dark:text-stone-400 cursor-pointer"
                    title={t.common.delete}
                    aria-label={`${t.common.delete}: ${d.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-line px-3 py-2 text-[11px] text-stone-500 dark:text-stone-400">
        {selected.length > 0
          ? fmt(t.dock.groundingSelected, { n: selected.length })
          : t.dock.groundingHint}
      </div>
    </div>
  );
}
