import { useState, useRef, useEffect, useLayoutEffect, useId, memo, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { ChevronDown, Check, Sparkles } from "lucide-react";
import { selectModel } from "../features/provider/providerSlice";
import { cn } from "../lib/utils";
import type { RootState } from "../store";
import type { ModelInfo } from "../features/provider/providerSlice";

const MODELS: ModelInfo[] = [
  {
    id: "sastra-auto",
    provider: "sastra",
    model: "sastra-auto",
    name: "Sastra Auto",
    type: "cloud",
    category: "Sastra",
    description: "Automatically picks the best model for your request.",
    recommended: true,
  },
  {
    id: "gpt-5.6",
    provider: "openai",
    model: "gpt-5.6",
    name: "GPT-5.6",
    type: "cloud",
    category: "OpenAI",
    description: "Strong reasoning and coding with broad knowledge.",
  },
  {
    id: "claude-sonnet-5",
    provider: "anthropic",
    model: "claude-sonnet-5",
    name: "Claude Sonnet 5",
    type: "cloud",
    category: "Anthropic",
    description: "Fast, capable, and great for long conversations.",
  },
  {
    id: "gemini-3.1-pro",
    provider: "google",
    model: "gemini-3.1-pro",
    name: "Gemini 3.1 Pro",
    type: "cloud",
    category: "Google",
    description: "Multimodal with strong Khmer language support.",
  },
];

export default memo(function ModelSelector() {
  const dispatch = useDispatch();
  const selectedModelId = useSelector((s: RootState) => s.provider.selectedModelId);
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640,
  );
  const [desktopPosition, setDesktopPosition] = useState({ left: 16, bottom: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  const activeModel = MODELS.find((m) => m.id === selectedModelId) || MODELS[0];

  useEffect(() => {
    const updateViewport = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !dropdownRef.current?.contains(target) &&
        !menuRef.current?.contains(target) &&
        !backdropRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const selected = Math.max(0, MODELS.findIndex((m) => m.id === selectedModelId));
    itemRefs.current[selected]?.focus();

    if (isMobile) return;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(384, window.innerWidth - 32);
      setDesktopPosition({
        left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)),
        bottom: window.innerHeight - rect.top + 10,
      });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, selectedModelId, isMobile]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const choose = (model: ModelInfo) => {
    dispatch(selectModel(model));
    close(true);
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter((el): el is HTMLButtonElement => !!el);
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "Tab") close(false);
  };

  const menuPanel = (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-label="Model selection"
      onKeyDown={onMenuKey}
      className={
        isMobile
          ? "fixed inset-x-0 bottom-0 z-[81] max-h-[min(70dvh,30rem)] overflow-y-auto rounded-t-3xl border border-line-strong bg-surface/98 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2xl shadow-black/40 backdrop-blur-xl animate-fade-in"
          : "fixed z-[90] w-[24rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-line-strong bg-surface p-2 shadow-2xl shadow-black/20 dark:shadow-black/90 animate-scale-in"
      }
      style={isMobile ? undefined : desktopPosition}
    >
      {isMobile && (
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-9 rounded-full bg-stone-400/50" />
      )}

      <div className="mb-1.5 border-b border-line px-3 py-1.5">
        <span className="font-heading text-xs font-semibold text-amber-700 dark:text-gold">
          Select Model
        </span>
      </div>

      <div className="space-y-1">
        {MODELS.map((model, i) => {
          const isSelected = model.id === selectedModelId;
          return (
            <button
              key={model.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => choose(model)}
              className={cn(
                "relative min-h-[3.5rem] w-full flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 sm:py-2.5",
                isSelected
                  ? "bg-gold/10 text-amber-800 before:absolute before:inset-y-3 before:left-0 before:w-0.5 before:rounded-full before:bg-gold dark:text-gold"
                  : "text-stone-700 hover:bg-raised hover:text-stone-900 dark:text-stone-300 dark:hover:text-stone-100",
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  aria-hidden="true"
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    isSelected
                      ? "bg-gold/15 text-amber-700 dark:text-gold"
                      : "bg-panel text-stone-600 dark:text-stone-300",
                  )}
                >
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="font-heading text-sm font-semibold leading-snug">
                    {model.name}
                  </span>
                  <p className="mt-0.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    {model.description}
                  </p>
                </div>
              </div>

              {isSelected && (
                <Check className="h-4 w-4 shrink-0 text-amber-700 dark:text-gold stroke-[2.5]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-2 border-t border-line px-3 py-2">
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Some models may be temporarily unavailable.
        </p>
      </div>
    </div>
  );

  return (
    <div ref={dropdownRef} className="relative inline-block text-left select-none">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all duration-200 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
          open
            ? "border-gold bg-gold/20 text-amber-800 dark:text-gold ring-1 ring-gold/40"
            : "border-line-strong bg-raised/90 text-stone-800 dark:text-stone-200 hover:border-gold/60 hover:text-amber-700 dark:hover:text-gold hover:bg-raised",
        )}
        aria-label={`Model: ${activeModel.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
      >
        <span className="h-2 w-2 rounded-full bg-amber-700 dark:bg-gold" aria-hidden="true" />
        <span className="font-heading font-semibold text-[12px]">{activeModel.name}</span>
        <ChevronDown
          className={cn("h-3 w-3 text-stone-500 dark:text-stone-400 transition-transform duration-200", open && "rotate-180 text-amber-700 dark:text-gold")}
        />
      </button>

      {open && isMobile && createPortal(
        <>
          <button
            ref={backdropRef}
            type="button"
            aria-label="Close model menu"
            onClick={() => close(true)}
            className="fixed inset-0 z-[80] cursor-default bg-black/45 backdrop-blur-[2px]"
          />
          {menuPanel}
        </>,
        document.body,
      )}
      {open && !isMobile && createPortal(menuPanel, document.body)}
    </div>
  );
});