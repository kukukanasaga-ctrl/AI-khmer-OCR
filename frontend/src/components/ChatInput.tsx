import { useEffect, useRef, useState, useCallback, type KeyboardEvent, type DragEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Send, Square, X, Mic, MicOff, Paperclip, FileText, Newspaper, GraduationCap, Globe, Sparkles, ChevronDown } from "lucide-react";
import { selectModel } from "../features/provider/providerSlice";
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
  setUseTools,
} from "../features/chat/chatSlice";
import DocPicker, { type DocPickerHandle } from "../features/workspace/DocPicker";
import MentionPicker, { type MentionPickerHandle } from "../features/chat/MentionPicker";
import { findMention } from "../features/chat/mention";
import type { MessageRef, RefKind } from "../types/chat";
import type { WorkspaceFile } from "../features/workspace/types";
import { fmt } from "../lib/route";
import type { RootState } from "../store";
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
  /** Empty chat: show quick prompt pills above the dock. */
  showQuickPrompts?: boolean;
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
  showQuickPrompts = false,
}: ChatInputProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const pickerRef = useRef<DocPickerHandle>(null);

  const ref = useRef<HTMLTextAreaElement>(null);
  const composingRef = useRef(false);
  const userTypedRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  const attachments = useSelector((s: RootState) => s.chat.attachments);
  const workspaceDocs = useSelector((s: RootState) => s.chat.workspaceDocs);
  const useTools = useSelector((s: RootState) => s.chat.useTools);
  const models = useSelector((s: RootState) => s.provider.models);
  const selectedModelId = useSelector((s: RootState) => s.provider.selectedModelId);
  const currentModel = models.find((m) => m.id === selectedModelId) ?? models[0];
  // "/" at the start opens the picker of the user's Files folders and documents.
  const pickerOpen = value.startsWith("/");

  // "@" opens the menu of documents, news and lessons to attach (Esc hides it for that "@").
  const mentionRef = useRef<MentionPickerHandle>(null);
  const [caret, setCaret] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const mention = pickerOpen ? null : findMention(value, caret);
  if (!mention && dismissedAt !== null) setDismissedAt(null);
  const mentionOpen = !!mention && mention.start !== dismissedAt;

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
    window.addEventListener("cambo-attach-doc", onAttachDoc);
    return () => window.removeEventListener("cambo-attach-doc", onAttachDoc);
  }, [dispatch]);

  const handleTranscript = useCallback((transcript: string) => {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    setValue(trimmed);
    ref.current?.focus();
  }, []);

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
    if (speech.listening && speech.interim && !userTypedRef.current) {
      setValue(speech.interim);
    }
  }, [speech.listening, speech.interim]);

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
    if ((!trimmed && attachments.length === 0) || disabled) return;
    onSend(trimmed);
    setValue("");
    userTypedRef.current = false;
    if (ref.current) {
      ref.current.style.height = `${INPUT_MIN_HEIGHT}px`;
    }
  };

  return (
    <div className="relative z-20 max-w-full shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 sm:px-6 sm:pb-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-10 h-10 bg-basalt"
        style={{
          maskImage: "linear-gradient(to bottom, transparent 0%, black 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 100%)",
        }}
      />
      <div className="relative mx-auto max-w-[820px]">
        {/* Quick prompt pills (empty state only) */}
        {showQuickPrompts && !pickerOpen && !plusMenuOpen && !mentionOpen && !value && workspaceDocs.length === 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
            {[t.welcome.pills.popular, t.welcome.pills.angkor, t.welcome.pills.laws, t.welcome.pills.startup].map((pill, index) => (
              <button
                key={pill.label}
                type="button"
                disabled={disabled}
                onClick={() => onSend(pill.prompt)}
                className="animate-float-in-left inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3.5 py-1.5 text-xs font-medium text-stone-700 backdrop-blur-md transition-colors hover:border-amber-500/50 hover:bg-amber-500/15 disabled:opacity-50 cursor-pointer dark:border-white/15 dark:bg-black/50 dark:text-zinc-50"
                style={{ animationDelay: `${index * 90}ms` }}
              >
                <Sparkles className="h-3 w-3 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                {pill.label}
              </button>
            ))}
          </div>
        )}
        {pickerOpen && !plusMenuOpen && (
          <DocPicker
            ref={pickerRef}
            query={value.slice(1)}
            onPick={pickDocument}
            onResetQuery={() => setValue("/")}
            onClose={() => setValue("")}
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
          />
        ) : null}

        {/* Main composer */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "group relative flex flex-col rounded-2xl border border-black/10 bg-[rgb(var(--sa-glass)/0.72)] px-3 py-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.14)] backdrop-blur-md transition-[border-color,box-shadow,background-color]",
            "focus-within:border-amber-500/50 focus-within:shadow-[0_18px_50px_rgba(245,158,11,0.16)] dark:border-white/15 dark:shadow-[0_18px_50px_rgba(0,0,0,0.45)]",
            dragOver && "border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10",
          )}
        >
          {dragOver && (
            <div className="absolute inset-2 z-30 flex items-center justify-center rounded-[12px] border border-dashed border-gold/70 bg-surface/95 text-sm font-semibold text-amber-800 dark:text-gold backdrop-blur-md pointer-events-none">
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
            <div className="mb-2 flex flex-wrap gap-2 pt-0.5 z-10 px-1">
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

          {/* Multilingual Text Input Area */}
          <div className="relative z-10 flex w-full items-start gap-2 px-1 sm:px-1.5">
            <textarea
              ref={ref}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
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
              disabled={disabled}
              rows={1}
              maxLength={MAX_LENGTH}
              aria-label={t.input.placeholder}
              aria-describedby="chat-input-shortcuts"
              title={t.input.shortcuts}
              style={{ minHeight: `${INPUT_MIN_HEIGHT}px`, overflowY: "hidden" }}
              className="chat-copy w-full resize-none bg-transparent px-1 py-1.5 text-[15.5px] leading-[1.55] text-stone-900 dark:text-[#F5F3EA] placeholder:text-stone-500 dark:placeholder:text-[#A3AA9E] focus:outline-none scrollbar-thin sm:text-base"
            />
            {value && (
              <button
                type="button"
                onClick={() => {
                  setValue("");
                  userTypedRef.current = false;
                  if (ref.current) {
                    ref.current.style.height = `${INPUT_MIN_HEIGHT}px`;
                    ref.current.focus();
                  }
                }}
                className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-black/5 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-stone-200 cursor-pointer"
                title={t.input.clearInput}
                aria-label={t.input.clearInput}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Bottom toolbar */}
          <div className="relative z-10 mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/60 px-0.5 pt-2">
            {/* Keep model and reference actions visible; typing "@" and "/" still works too. */}
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen((open) => !open);
                  if (mention) setDismissedAt(mention.start);
                  ref.current?.focus();
                }}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface/70 px-2.5 text-[12px] font-medium text-stone-600 transition-colors hover:border-amber-500/50 hover:bg-raised hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-amber-300 cursor-pointer"
                title={t.input.mentionTitle}
                aria-label={t.input.mentionTitle}
                aria-haspopup="dialog"
                aria-expanded={plusMenuOpen}
                data-plus-menu-trigger
              >
                <span>+ Attach</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface/70 px-2.5 text-[12px] font-medium text-stone-600 transition-colors hover:border-amber-500/50 hover:bg-raised hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-amber-300 cursor-pointer"
                title={t.input.attachImages}
                aria-label={t.input.attachImages}
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Image</span>
              </button>
              {speech.supported && (
                <button
                  type="button"
                  onClick={speech.listening ? speech.stop : speech.start}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
                    speech.listening
                      ? "animate-pulse border-rose-500/40 bg-rose-500/15 text-rose-500 dark:text-rose-400"
                      : "border-line bg-surface/70 text-stone-600 hover:border-amber-500/50 hover:bg-raised hover:text-amber-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-amber-300",
                  )}
                  title={speech.listening ? t.input.stopListening : t.input.voiceInput}
                  aria-label={speech.listening ? t.input.stopListening : t.input.voiceInput}
                >
                  {speech.listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{speech.listening ? "Listening" : "Voice"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => dispatch(setUseTools(!useTools))}
                aria-pressed={useTools}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
                  useTools
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300",
                )}
                title="Web search"
                aria-label="Web search"
              >
                <Globe className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Web Search</span>
              </button>
            </div>

            {/* Right Action Tools */}
            <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Model dropdown */}
              {currentModel && (
                <label className="relative hidden h-9 items-center gap-1.5 rounded-lg border border-line bg-surface/70 pl-2.5 pr-2 text-[12px] font-medium text-stone-700 transition-colors hover:border-amber-500/40 focus-within:border-amber-500/50 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 sm:flex">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                  <select
                    aria-label="AI model"
                    value={currentModel.id}
                    onChange={(e) => dispatch(selectModel(e.target.value))}
                    className="max-w-[9.5rem] cursor-pointer appearance-none truncate bg-transparent pr-4 text-[12px] font-medium text-stone-700 focus:outline-none dark:text-zinc-200"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id} className="bg-surface text-stone-900 dark:text-zinc-100">
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                </label>
              )}
              {/* Character counter (only when longer than 200 chars) */}
              {value.length > 200 && (
                <span className="mr-1 select-none font-mono text-[10px] tabular-nums text-stone-500">
                  {value.length}/{MAX_LENGTH}
                </span>
              )}

              {/* Image upload hidden file input */}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />

              {/* Main Amber Send Button */}
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="amber-cta flex h-9 w-9 items-center justify-center rounded-xl transition-[filter,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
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
                    "flex h-9 w-9 items-center justify-center rounded-full transition-[filter,transform,background-color,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer",
                    value.trim() || attachments.length > 0
                      ? "amber-cta active:scale-95"
                      : "cursor-not-allowed border border-line bg-raised text-stone-400 dark:border-white/10 dark:text-zinc-500",
                  )}
                  title={t.input.sendMessage}
                  aria-label={t.input.sendMessage}
                >
                  <Send className="h-4 w-4 ml-0.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Keyboard hint: a tooltip on the box (title) and read out by screen readers, instead of a line of its own */}
        <span id="chat-input-shortcuts" className="sr-only">{t.input.shortcuts}</span>

        {/* Disclaimer below the input bar */}
        <p className="text-center text-[11px] text-stone-400 dark:text-stone-500 mt-2">SASTRA AI can make mistakes. Verify important information.</p>
      </div>
    </div>
  );
}
