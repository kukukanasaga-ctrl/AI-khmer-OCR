import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ChevronDown, Check, Loader2 } from "lucide-react";
import { selectModel, type ModelInfo } from "../features/provider/providerSlice";
import type { RootState } from "../store";
import { cn } from "../lib/utils";

/**
 * The model for this conversation. It sits in the header because the model is a property of the
 * task you are doing, not a setting you change once a year.
 */
export default function ModelPicker() {
  const dispatch = useDispatch();
  const models = useSelector((s: RootState) => s.provider.models);
  const selectedId = useSelector((s: RootState) => s.provider.selectedModelId);
  const currentModel = useSelector((s: RootState) => s.provider.currentModel);
  const loading = useSelector((s: RootState) => s.provider.isLoadingModels);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const current = models.find((m) => m.id === selectedId);
  const label = current?.name || currentModel || "Default model";

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const pick = (m: ModelInfo) => {
    dispatch(selectModel(m));
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Model: ${label}`}
        className="flex h-8 max-w-[15rem] items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12px] text-stone-700 transition-colors hover:border-gold/50 hover:bg-raised dark:text-stone-300 cursor-pointer"
        title={`Model: ${label}`}
      >
        {loading && <Loader2 className="h-3 w-3 shrink-0 animate-spin" />}
        <span className="truncate">{label}</span>
        <ChevronDown className="h-3 w-3 shrink-0 text-stone-500" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose a model"
          className="absolute right-0 top-full z-50 mt-1.5 max-h-80 w-72 overflow-y-auto rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.24)] scrollbar-thin"
        >
          {models.map((m) => {
            const active = m.id === selectedId;
            const unavailable = m.status === "unconfigured";
            return (
              <button
                key={m.id}
                type="button"
                role="option"
                aria-selected={active}
                disabled={unavailable}
                onClick={() => pick(m)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                  unavailable ? "cursor-not-allowed opacity-45" : "cursor-pointer hover:bg-raised",
                  active && "bg-raised",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-stone-900 dark:text-stone-100">{m.name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-stone-500 dark:text-stone-400">
                    {m.type === "local" ? "Local" : "Cloud"}
                    {m.param_size ? ` · ${m.param_size}` : ""}
                    {unavailable ? " · not configured" : ""}
                  </p>
                </div>
                {active && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-gold" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
