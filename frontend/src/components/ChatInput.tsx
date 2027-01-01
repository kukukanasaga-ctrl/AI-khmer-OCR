import { useEffect, useRef, useState, useCallback, type KeyboardEvent, type DragEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Send, Square, X, Mic, MicOff, Paperclip, FileText, Newspaper, GraduationCap, Plus, Languages, Sparkles } from "lucide-react";
import { cn } from "../lib/utils";
import { useTranslation } from "../i18n/useTranslation";
import {
  addAttachment,
  addWorkspaceDoc,
  MAX_MESSAGE_REFS,
  removeAttachment,
  removeWorkspaceDoc,
  sameRef,
  setWorkspaceDocs,
} from "../features/chat/chatSlice";
import DocPicker, { type DocPickerHandle } from "../features/workspace/DocPicker";
import MentionPicker, { type MentionPickerHandle } from "../features/chat/MentionPicker";
import { findMention } from "../features/chat/mention";
import type { MessageRef, RefKind } from "../types/chat";
import type { WorkspaceFile } from "../features/workspace/types";
import { fmt } from "../lib/route";
import type { RootState } from "../store";
import { setMode } from "../features/modes/modesSlice";
import { useSpeechRecognition } from "../hooks/useSpeechRecognition";

const MAX_LENGTH = 4000;
// One line of 16px text plus padding; the box grows up to INPUT_MAX_HEIGHT, then scrolls.
const INPUT_MIN_HEIGHT = 32;
const INPUT_MAX_HEIGHT = 160;
const MAX_IMAGE_MB = 8;

const REF_ICONS: Record<RefKind, typeof FileText> = { doc: FileText, news: Newspaper, lesson: GraduationCap };

interface ChatInputProps {
  /** `docs`: Files documents to send with this message (picking a document sends at once). */
  onSend: (text: string, opts?: { docs?: { id: string; name: string }[] }) => void;
  onStop: () => void;
  disabled: boolean;
  isStreaming: boolean;
  /** "home" is the compact composer on the empty home screen. */
  variant?: "home" | "chat";
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export default function ChatInput({
  onSend,
  onStop,
  disabled,
  isStreaming,
  variant = "chat",
}: ChatInputProps) {
  const isHome = variant === "home";
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  // Escape hides the "/" picker without touching what was typed; retyping "/" reopens it.
  const [slashDismissed, setSlashDismissed] = useState(false);
  const pickerRef = useRef<DocPickerHandle>(null);
  const valueRef = useRef(value);
  const dictationBaseRef = useRef("");
  const dictationActiveRef = useRef(false);

  const ref = useRef<HTMLTextAreaElement>(null);
  const composingRef = useRef(false);
  const userTypedRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  const attachments = useSelector((s: RootState) => s.chat.attachments);
  const workspaceDocs = useSelector((s: RootState) => s.chat.workspaceDocs);
  const currentMode = useSelector((s: RootState) => s.modes.current);
  // "/" at the start opens the picker of the user's Files folders and documents.
  const pickerOpen = value.startsWith("/") && !slashDismissed;

  // "@" opens the menu of documents, news and lessons to attach (Esc hides it for that "@").
  const mentionRef = useRef<MentionPickerHandle>(null);
  const [caret, setCaret] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const mention = pickerOpen ? null : findMention(value, caret);
  if (!mention && dismissedAt !== null) setDismissedAt(null);
  const mentionOpen = !!mention && mention.start !== dismissedAt;
  // What the composer tells a screen reader about the open list (the caret never leaves the textarea).
  const [mentionAria, setMentionAria] = useState<{ listboxId: string; rowId?: string } | null>(null);
  const reportActiveRow = useCallback((rowId: string | undefined, listboxId: string) => {
    setMentionAria((prev) => (prev && prev.listboxId === listboxId && prev.rowId === rowId ? prev : { listboxId, rowId }));
  }, []);

  const placeCaret = (at: number) => {
    setCaret(at);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(at, at);
    });
  };

  const attachRef = (item: MessageRef) => {
    if (workspaceDocs.length >= MAX_MESSAGE_REFS && !workspaceDocs.some((d) => sameRef(d, item))) {
      toast.error(fmt(t.input.mentionLimit, { n: MAX_MESSAGE_REFS }));
      return false;
    }
    dispatch(addWorkspaceDoc(item));
    return true;
  };

  /** Attach what was picked, and take the "@…" out of the text. */
  const pickRef = (item: MessageRef) => {
    if (!mention || !attachRef(item)) return;
    setValue(value.slice(0, mention.start) + value.slice(caret));
    placeCaret(mention.start);
  };

  const pickPlusRef = (item: MessageRef) => {
    if (!attachRef(item)) return;
    setPlusMenuOpen(false);
    ref.current?.focus();
  };

  /** Opening or leaving a list in the menu starts its search afresh: keep just the "@". */
  const resetMentionQuery = () => {
    if (!mention) return;
    setValue(value.slice(0, mention.start + 1) + value.slice(caret));
    placeCaret(mention.start + 1);
  };

  const pickDocument = (file: WorkspaceFile) => {
    setValue("");
    setSlashDismissed(false);
    userTypedRef.current = false;
    onSend(fmt(t.input.summarizeDoc, { name: file.name }), { docs: [{ id: file.id, name: file.name }] });
  };

  useEffect(() => {
    const onAttachDoc = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string; name?: string }>).detail;
      if (!detail?.id || !detail?.name) return;
      dispatch(setWorkspaceDocs([{ id: detail.id, name: detail.name }]));
      ref.current?.focus();
    };
    const onDraft = (e: Event) => {
      const detail = (e as CustomEvent<{ text?: string }>).detail;
      if (typeof detail?.text !== "string") return;
      setValue(detail.text.slice(0, MAX_LENGTH));
      setSlashDismissed(false);
      setCaret(Math.min(detail.text.length, MAX_LENGTH));
      userTypedRef.current = false;
      ref.current?.focus();
      const end = Math.min(detail.text.length, MAX_LENGTH);
      requestAnimationFrame(() => ref.current?.setSelectionRange(end, end));
    };
    window.addEventListener("cambo-attach-doc", onAttachDoc);
    window.addEventListener("cambo-draft", onDraft);
    return () => {
      window.removeEventListener("cambo-attach-doc", onAttachDoc);
      window.removeEventListener("cambo-draft", onDraft);
    };
  }, [dispatch]);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  /** Dictation is appended to what was already typed instead of replacing it. */
  const joinDictation = useCallback((base: string, spoken: string) => {
    const text = spoken.trim();
    if (!text) return base;
    const joined = base.trimEnd() ? `${base.trimEnd()} ${text}` : text;
    return joined.slice(0, MAX_LENGTH);
  }, []);

  const handleTranscript = useCallback((transcript: string) => {
    // Typing during dictation wins: never overwrite what the user wrote themselves.
    if (!transcript.trim() || userTypedRef.current) return;
    setValue(joinDictation(dictationBaseRef.current, transcript));
    ref.current?.focus();
  }, [joinDictation]);

  const handleError = useCallback((error: string) => {
    if (!error) return;
    console.warn("Voice input:", error);
    if (
      error.includes("denied") ||
      error.includes("microphone") ||
      error.includes("not found") ||
      error.includes("not supported")
    ) {
      toast.error(error, { duration: 4000 });
    }
  }, []);

  const speech = useSpeechRecognition({
    onResult: handleTranscript,
    onError: handleError,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!value) {
      el.style.height = `${INPUT_MIN_HEIGHT}px`;
      el.style.overflowY = "hidden";
      return;
    }
    const raf = requestAnimationFrame(() => {
      el.style.height = `${INPUT_MIN_HEIGHT}px`;
      const targetHeight = Math.min(Math.max(el.scrollHeight, INPUT_MIN_HEIGHT), INPUT_MAX_HEIGHT);
      el.style.height = `${targetHeight}px`;
      // Only show a scrollbar once the box has reached its maximum height.
      el.style.overflowY = el.scrollHeight > INPUT_MAX_HEIGHT ? "auto" : "hidden";
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  useEffect(() => {
    if (speech.listening) {
      if (!dictationActiveRef.current) {
        dictationActiveRef.current = true;
        dictationBaseRef.current = valueRef.current;
      }
    } else {
      dictationActiveRef.current = false;
    }
  }, [speech.listening]);

  useEffect(() => {
    if (speech.listening && speech.interim && !userTypedRef.current) {
      setValue(joinDictation(dictationBaseRef.current, speech.interim));
    }
  }, [speech.listening, speech.interim, joinDictation]);

  async function handleImages(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name} is not an image`);
        continue;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        toast.error(`${file.name} exceeds ${MAX_IMAGE_MB}MB limit`);
        continue;
      }
      try {
        const dataUrl = await fileToDataUrl(file);
        dispatch(addAttachment({ id: crypto.randomUUID(), dataUrl, name: file.name }));
      } catch {
        toast.error(`Failed to load ${file.name}`);
      }
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      handleImages(e.target.files);
      e.target.value = "";
    }
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    setDragOver(true);
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    setDragOver(false);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImages(e.dataTransfer.files);
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const items = Array.from(e.clipboardData.items);
    const imageFiles: File[] = [];
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      handleImages(imageFiles);
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // The document picker (or the "@" menu) gets the arrow keys, Enter and Escape while it is open.
    if (pickerOpen && !composingRef.current && pickerRef.current?.onKey(e)) return;
    if ((plusMenuOpen || mentionOpen) && !composingRef.current && mentionRef.current?.onKey(e)) return;

    if (e.key === "Enter" && !e.shiftKey && !composingRef.current) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    const trimmed = value.trim();
    if ((!trimmed && attachments.length === 0) || disabled || isStreaming) return;
    onSend(trimmed);
    setValue("");
    setSlashDismissed(false);
    userTypedRef.current = false;
    if (ref.current) {
      ref.current.style.height = `${INPUT_MIN_HEIGHT}px`;
    }
  };

  const plusButton = (
    <button
      type="button"
      onClick={() => {
        setPlusMenuOpen((open) => !open);
        if (mention) setDismissedAt(mention.start);
        ref.current?.focus();
      }}
      className={cn(
        "shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
        isHome
          ? "flex h-8 w-8 bg-black/[0.04] text-stone-600 hover:bg-black/[0.08] hover:text-stone-900 dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.13] dark:hover:text-white sm:h-9 sm:w-9 md:h-10 md:w-10"
          : "flex h-9 w-9 bg-black/[0.04] text-stone-600 hover:bg-black/[0.08] hover:text-stone-900 dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.13] dark:hover:text-white",
      )}
      title={t.input.mentionTitle}
      aria-label={t.input.mentionTitle}
      aria-haspopup="dialog"
      aria-expanded={plusMenuOpen}
      data-plus-menu-trigger
    >
      <Plus className={isHome ? "h-4 w-4 sm:h-[18px] sm:w-[18px] md:h-5 md:w-5" : "h-5 w-5"} aria-hidden="true" />
    </button>
  );

  const composerTextarea = (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        if (!e.target.value.startsWith("/")) setSlashDismissed(false);
        setCaret(e.target.selectionStart ?? e.target.value.length);
        userTypedRef.current = true;
        setPlusMenuOpen(false);
      }}
      onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      onCompositionStart={() => (composingRef.current = true)}
      onCompositionEnd={() => (composingRef.current = false)}
      placeholder={t.input.placeholder}
      rows={1}
      maxLength={MAX_LENGTH}
      aria-label={t.input.placeholder}
      aria-describedby="chat-input-shortcuts"
      aria-expanded={mentionOpen || undefined}
      aria-controls={mentionOpen ? mentionAria?.listboxId : undefined}
      aria-activedescendant={mentionOpen ? mentionAria?.rowId : undefined}
      title={t.input.shortcuts}
      style={{ minHeight: `${INPUT_MIN_HEIGHT}px`, overflowY: "hidden" }}
      className={cn(
        "chat-copy min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 leading-[1.55] text-stone-900 dark:text-[#F5F3EA] placeholder:text-stone-500 dark:placeholder:text-[#A3AA9E] focus:outline-none scrollbar-thin",
        isHome
          ? "text-[14px] placeholder:text-stone-600 dark:placeholder:text-zinc-300 sm:text-[15px] md:text-base"
          : "chat-placeholder-anim text-[15.5px] sm:text-base",
      )}
    />
  );

  const charCount = value.length > 200 && (
    <span
      role="status"
      className={cn(
        "shrink-0 select-none font-mono text-[10px] tabular-nums",
        value.length >= MAX_LENGTH * 0.95 ? "text-rose-500" : "text-stone-500",
      )}
    >
      {value.length}/{MAX_LENGTH}
    </span>
  );

  const clearButton = value ? (
    <button
      type="button"
      onClick={() => {
        setValue("");
        setSlashDismissed(false);
        userTypedRef.current = false;
        if (ref.current) {
          ref.current.style.height = `${INPUT_MIN_HEIGHT}px`;
          ref.current.focus();
        }
      }}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-black/5 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-stone-200 cursor-pointer"
      title={t.input.clearInput}
      aria-label={t.input.clearInput}
    >
      <X className="h-3 w-3" />
    </button>
  ) : null;

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="image/*"
      multiple
      className="hidden"
      onChange={handleFileChange}
    />
  );

  const attachButton = (
    <button
      type="button"
      onClick={() => fileRef.current?.click()}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-black/[0.06] hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer",
        isHome ? "h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10" : "h-9 w-9",
      )}
      title={t.input.attachImages}
      aria-label={t.input.attachImages}
    >
      <Paperclip className={isHome ? "h-4 w-4 sm:h-[18px] sm:w-[18px] md:h-5 md:w-5" : "h-[18px] w-[18px]"} />
    </button>
  );

  const micButton = (
    <button
      type="button"
      onClick={speech.listening ? speech.stop : speech.start}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
        isHome ? "h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10" : "h-9 w-9",
        speech.listening
          ? "animate-pulse bg-rose-500/15 text-rose-500 dark:text-rose-400"
          : "text-stone-500 hover:bg-black/[0.06] hover:text-stone-900 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white",
      )}
      title={speech.listening ? t.input.stopListening : t.input.voiceInput}
      aria-label={speech.listening ? t.input.stopListening : t.input.voiceInput}
    >
      {speech.listening ? (
        <MicOff className={isHome ? "h-4 w-4 sm:h-[18px] sm:w-[18px] md:h-5 md:w-5" : "h-[18px] w-[18px]"} />
      ) : (
        <Mic className={isHome ? "h-4 w-4 sm:h-[18px] sm:w-[18px] md:h-5 md:w-5" : "h-[18px] w-[18px]"} />
      )}
    </button>
  );

  const sendButton = isStreaming ? (
    <button
      type="button"
      onClick={onStop}
      className={cn(
        "amber-cta flex items-center justify-center rounded-full transition-[filter,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer",
        isHome ? "h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10" : "h-9 w-9",
      )}
      title={t.input.stopGenerating}
      aria-label={t.input.stopGenerating}
    >
      <Square className="h-3.5 w-3.5 fill-current" />
    </button>
  ) : (
    <button
      type="button"
      onClick={handleSubmit}
      disabled={!value.trim() && attachments.length === 0}
      className={cn(
        "flex h-8 items-center justify-center rounded-full transition-[filter,transform,background-color,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer sm:h-9 md:h-10",
        isHome ? "w-8 px-0 sm:w-9 md:w-10" : "h-9 w-9",
        value.trim() || attachments.length > 0
          ? isHome
            ? "bg-[#865400] text-white hover:bg-[#704607] active:scale-95 dark:bg-[#D4A75A]/90 dark:text-[#231A0B] dark:hover:bg-[#C29345]"
            : "bg-amber-500 text-white shadow-sm hover:bg-amber-600 active:scale-95"
          : isHome
            ? "cursor-not-allowed bg-[#D4A75A]/80 text-[#231A0B] dark:bg-[#D4A75A]/80 dark:text-[#231A0B]"
            : "cursor-not-allowed bg-black/[0.05] text-stone-400 dark:bg-white/[0.08] dark:text-zinc-500",
      )}
      title={t.input.sendMessage}
      aria-label={t.input.sendMessage}
    >
      <Send className="h-4 w-4 ml-0.5" />
    </button>
  );

  const modeToggleClass = (active: boolean) =>
    cn(
      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
      active
        ? "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200"
        : "text-stone-500 hover:bg-black/[0.06] hover:text-stone-900 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white",
    );

  const quickModeToggles = (
    <>
      <button
        type="button"
        onClick={() => dispatch(setMode(currentMode === "translate" ? "chat" : "translate"))}
        aria-pressed={currentMode === "translate"}
        aria-label={t.modes.translate.name}
        title={t.modes.translate.name}
        className={modeToggleClass(currentMode === "translate")}
      >
        <Languages className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">{t.modes.translate.name}</span>
      </button>
      <button
        type="button"
        onClick={() => dispatch(setMode(currentMode === "image" ? "chat" : "image"))}
        aria-pressed={currentMode === "image"}
        aria-label={t.files.create}
        title={t.modes.image.name}
        className={modeToggleClass(currentMode === "image")}
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">{t.files.create}</span>
      </button>
    </>
  );

  return (
    <div
      className={cn(
        "relative z-20 max-w-full shrink-0",
        isHome ? "w-full" : "px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 sm:px-6 sm:pb-4",
      )}
    >
      {!isHome && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-10 h-10 bg-basalt"
          style={{
            maskImage: "linear-gradient(to bottom, transparent 0%, black 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 100%)",
          }}
        />
      )}
      <div className={cn("relative mx-auto", isHome ? "w-full" : "max-w-3xl")}>
        {pickerOpen && !plusMenuOpen && (
          <DocPicker
            ref={pickerRef}
            query={value.slice(1)}
            onPick={pickDocument}
            onResetQuery={() => setValue("/")}
            onClose={() => setSlashDismissed(true)}
          />
        )}
        {plusMenuOpen ? (
          <MentionPicker
            key="plus-menu"
            ref={mentionRef}
            query=""
            onPick={pickPlusRef}
            onResetQuery={() => {}}
            onClose={() => setPlusMenuOpen(false)}
            plusMenu
          />
        ) : mentionOpen && mention ? (
          <MentionPicker
            key={mention.start}
            ref={mentionRef}
            query={mention.query}
            onPick={pickRef}
            onResetQuery={resetMentionQuery}
            onClose={() => setDismissedAt(mention.start)}
            onActiveRow={reportActiveRow}
          />
        ) : null}

        {/* Main composer */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "group relative flex flex-col transition-[border-color,box-shadow,background-color]",
            !dragOver && "sastra-input-border",
            isHome
              ? cn(
                  "rounded-[24px] border border-[#A17A3E] bg-white/90 p-2 shadow-[0_8px_30px_rgba(180,140,80,0.14)] backdrop-blur-md focus-within:border-[#865400] focus-within:shadow-[0_10px_34px_rgba(180,140,80,0.22)] dark:border-[#D4AF37]/40 dark:bg-[#161513]/85 dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] dark:focus-within:border-[#D4AF37]/70 dark:focus-within:shadow-[0_0_0_1px_rgba(212,175,55,0.14),0_10px_34px_rgba(212,175,55,0.16)] sm:p-2.5",
                )
              : "rounded-[24px] border border-stone-200/90 bg-white px-1 py-1 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_10px_30px_-12px_rgba(16,24,40,0.16)] focus-within:border-stone-300 focus-within:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_16px_38px_-16px_rgba(16,24,40,0.22)] dark:border-white/10 dark:bg-[#18181B] dark:focus-within:border-white/20",
            dragOver && "border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10",
          )}
        >
          {dragOver && (
            <div
              className={cn(
                "absolute inset-2 z-30 flex items-center justify-center border border-dashed border-gold/70 bg-surface/95 text-sm font-semibold text-amber-800 dark:text-gold backdrop-blur-md pointer-events-none",
                isHome && attachments.length === 0 ? "rounded-full" : "rounded-[20px]",
              )}
            >
              <Paperclip className="mr-2 h-4 w-4" />
              Drop image to attach
            </div>
          )}

          {/* Documents, news stories and lessons the next message is about */}
          {workspaceDocs.length > 0 && (
            <div className="z-10 mb-2 flex flex-wrap items-center gap-2 px-1 pt-0.5">
              <span className="font-khmer text-[11px] text-stone-500">{t.input.askingAbout}</span>
              {workspaceDocs.map((doc) => {
                const kind = doc.kind ?? "doc";
                const Icon = REF_ICONS[kind];
                const kindName = kind === "news" ? t.input.mentionKindNews : kind === "lesson" ? t.input.mentionKindLesson : t.input.mentionKindDoc;
                return (
                <span key={`${kind}:${doc.id}`} title={`${kindName}: ${doc.name}`} className="inline-flex max-w-[16rem] items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 py-1 pl-2 pr-1 text-xs text-gold">
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-label={kindName} />
                  <span className="truncate font-khmer">{doc.name}</span>
                  <button
                    type="button"
                    onClick={() => dispatch(removeWorkspaceDoc(doc.id))}
                    className="flex h-4 w-4 items-center justify-center rounded text-gold/70 hover:bg-gold/20 hover:text-gold cursor-pointer"
                    title={t.input.removeDoc}
                    aria-label={`${t.input.removeDoc}: ${doc.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
                );
              })}
            </div>
          )}

          {/* Image Attachments Tray */}
          {attachments.length > 0 && (
            <div className={cn("z-10 flex flex-wrap gap-2 px-1", isHome ? "mb-1.5 pt-0.5" : "mb-2 pt-0.5")}>
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="group relative h-12 w-12 sm:h-14 sm:w-14 overflow-hidden rounded-[12px] border border-line-strong bg-black/60 shadow-sm"
                >
                  <img
                    src={att.dataUrl}
                    alt={att.name || "Attachment"}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => dispatch(removeAttachment(att.id))}
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white opacity-100 shadow-sm transition-colors hover:bg-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                    title="Remove attachment"
                    aria-label={`Remove attachment: ${att.name || "image"}`}
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {isHome ? (
            /* Home composer: textarea above the existing action controls. */
            <div className="relative z-10 flex w-full min-w-0 flex-col">
              <div className="flex min-w-0 items-start gap-1 px-1 pb-1 pt-1 sm:gap-2 sm:px-2 sm:pt-2">
                {composerTextarea}
                {charCount}
                {clearButton}
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-2 px-1 pb-1 sm:px-2 sm:pb-2">
                <div className="flex shrink-0 items-center gap-1">
                  {fileInput}
                  {plusButton}
                  {attachButton}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  {micButton}
                  {sendButton}
                </div>
              </div>
            </div>
          ) : (
            /* Active-chat multi-line card: textarea above, toolbar below */
            <div className="relative z-10 flex w-full min-w-0 flex-col">
              <div className="flex items-start gap-1 px-4 pb-1 pt-3">
                {composerTextarea}
                {charCount}
                {clearButton}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2.5 pb-2.5 pt-0.5">
                <div className="flex min-w-0 items-center gap-0.5">
                  {fileInput}
                  {plusButton}
                  {attachButton}
                  {quickModeToggles}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-0.5">
                  {micButton}
                  {sendButton}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Keyboard hint: a tooltip on the box (title) and read out by screen readers, instead of a line of its own */}
        <span id="chat-input-shortcuts" className="sr-only">{t.input.shortcuts}</span>
      </div>
    </div>
  );
}
