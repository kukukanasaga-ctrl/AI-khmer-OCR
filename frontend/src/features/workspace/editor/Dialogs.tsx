import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "../../../lib/utils";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal shell: focus moves inside when it opens, Tab stays inside, Escape cancels and focus
 * returns to whatever opened it. Replaces `window.confirm` / `window.prompt`, which cannot be
 * translated and take the keyboard away from the page.
 */
export function Modal({
  open,
  title,
  onCancel,
  initialFocus,
  children,
}: {
  open: boolean;
  title: string;
  onCancel: () => void;
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (initialFocus?.current ?? panelRef.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    return () => previous?.focus();
  }, [open, initialFocus]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
      return;
    }
    if (e.key !== "Tab") return;
    const nodes = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const inside = panelRef.current?.contains(document.activeElement);
    if (e.shiftKey && (!inside || document.activeElement === first)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={onKeyDown}
        className="relative z-10 w-full max-w-sm rounded-2xl border border-line-strong bg-surface p-4 shadow-2xl"
      >
        <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

const SECONDARY =
  "rounded-xl border border-line px-3.5 py-2 text-[13px] font-semibold text-stone-700 hover:bg-raised dark:text-stone-200 cursor-pointer";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  return (
    <Modal open={open} title={title} onCancel={onCancel} initialFocus={confirmRef}>
      <p className="mt-2 text-[13px] text-stone-600 dark:text-stone-300">{message}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={SECONDARY}>
          {cancelLabel}
        </button>
        <button
          ref={confirmRef}
          type="button"
          onClick={onConfirm}
          className={cn(
            "rounded-xl px-3.5 py-2 text-[13px] font-bold cursor-pointer",
            destructive ? "bg-rose-600 text-white hover:bg-rose-500" : "amber-cta",
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function PromptDialog({
  open,
  title,
  label,
  defaultValue,
  confirmLabel,
  cancelLabel,
  onSubmit,
  onCancel,
}: {
  open: boolean;
  title: string;
  label: string;
  defaultValue: string;
  confirmLabel: string;
  cancelLabel: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setValue(defaultValue);
  }, [open, defaultValue]);

  return (
    <Modal open={open} title={title} onCancel={onCancel} initialFocus={inputRef}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(value.trim());
        }}
      >
        <label htmlFor="dialog-prompt-input" className="mt-3 block text-xs font-semibold text-stone-600 dark:text-stone-300">
          {label}
        </label>
        <input
          id="dialog-prompt-input"
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-basalt px-3 py-2 text-[13px] text-stone-900 dark:text-[#F5F3EA]"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={SECONDARY}>
            {cancelLabel}
          </button>
          <button type="submit" className="amber-cta rounded-xl px-3.5 py-2 text-[13px] font-bold cursor-pointer">
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
