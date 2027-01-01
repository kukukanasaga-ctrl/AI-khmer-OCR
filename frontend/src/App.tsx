import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Toaster, toast } from "react-hot-toast";
import { Loader2, PanelLeft } from "lucide-react";
import { StreamStopContext } from "./lib/streamControl";
import {
  addMessage,
  setSessionId,
  setStreaming,
  setProcessingStage,
  setGenerationError,
  setGenerationStopped,
  clearLastAssistant,
  appendToLastAssistant,
  setAssistantMeta,
  persistChat,
  resetChat,
  clearAttachments,
  setWorkspaceDocs,
  switchUserChat,
  setMessages,
  type ChatState,
  type ReplyLanguage,
} from "./features/chat/chatSlice";
import { conversationDocIds, conversationRefs, refKind, type ContextRefPayload } from "./features/chat/conversationDocs";
import type { MessageRef } from "./types/chat";
import { fetchModels } from "./features/provider/providerSlice";
import { setMode } from "./features/modes/modesSlice";
import { saveConversation, switchUserConversations, type SavedConversation } from "./features/conversations/conversationsSlice";
import { switchUserPins } from "./features/pin/pinSlice";
import { closeDock } from "./features/ui/uiSlice";
import {
  useClearSessionMutation,
  useCheckHealthQuery,
  useGetMessagesQuery,
} from "./features/chat/chatApi";
import { API_BASE, authHeaders } from "./config/api";
import { navigate, useRoute } from "./lib/route";
import { useTranslation } from "./i18n/useTranslation";
import ChatContainer from "./components/ChatContainer";
import ChatInput from "./components/ChatInput";
import ChatSidebar from "./components/chat/ChatSidebar";
import WelcomeScreen from "./components/WelcomeScreen";
import Dock from "./components/dock/Dock";
import CommandPalette from "./components/CommandPalette";
import { LazyAuthModal } from "./components/LazyPanels";
import NotificationCenter from "./features/notifications/NotificationCenter";
import { logout } from "./features/auth/authSlice";
import { loadCustomInstructions } from "./features/personalization/personalization";

import { getFontById } from "./data/fonts";
import type { AppDispatch, RootState } from "./store";

// Only signed-out visitors need the login screen, so it ships as its own chunk.
const LoginPage = lazy(() => import("./features/auth/LoginPage"));
// The Files workspace and its editor (with pdf.js) load only when opened.
const FilesView = lazy(() => import("./features/workspace/FilesView"));
const SettingsPage = lazy(() => import("./components/SettingsPage"));
const EditorView = lazy(() => import("./features/workspace/editor/EditorView"));
const LearningView = lazy(() => import("./features/learning/LearningView"));
const NewsView = lazy(() => import("./features/news/NewsPanel"));
const SubscriptionPage = lazy(() => import("./features/subscription/SubscriptionPage"));

const PageFallback = () => (
  <div className="flex h-full items-center justify-center">
    <Loader2 className="h-6 w-6 animate-spin text-gold" />
  </div>
);

export default function App() {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const route = useRoute();
  const { sessionId, messages, isStreaming, processingStage, generationError, generationStopped } = useSelector(
    (state: { chat: ChatState }) => state.chat,
  );
  const attachments = useSelector((s: RootState) => s.chat.attachments);
  const useTools = useSelector((s: RootState) => s.chat.useTools);
  const selectedDocs = useSelector((s: RootState) => s.documents.selected);
  const workspaceDocs = useSelector((s: RootState) => s.chat.workspaceDocs);
  const currentMode = useSelector((s: RootState) => s.modes.current);
  const currentProvider = useSelector((s: RootState) => s.provider.current);
  const currentModel = useSelector((s: RootState) => s.provider.currentModel);
  const currentUser = useSelector((s: RootState) => s.auth.user);
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  const responseLanguage = useSelector((s: RootState) => s.chat.responseLanguage || "en");
  const replyLanguage = useSelector((s: RootState) => s.chat.replyLanguage || "en");
  useEffect(() => {
    dispatch(fetchModels());
  }, [dispatch]);
  useEffect(() => {
    document.documentElement.lang = responseLanguage;
    const titles: Record<string, string> = {
      km: "សាស្ត្រា AI — ជំនួយការឆ្លាតវៃជាតិខ្មែរ",
      en: "Sastra AI — Your Assistant for Digitizing Khmer",
      fr: "Sastra AI — Votre assistant pour numériser le khmer",
      zh: "Sastra AI — 高棉文数字化助手",
    };
    document.title = titles[responseLanguage] || titles.en;
  }, [responseLanguage]);
  const [clearSession] = useClearSessionMutation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      const stored = localStorage.getItem("sastra_chat_sidebar_collapsed");
      if (stored === "1") return false;
      if (stored === "0") return true;
    } catch {
      /* storage can be unavailable in private mode */
    }
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
    return window.matchMedia("(min-width: 1024px)").matches;
  });

  useEffect(() => {
    try {
      localStorage.setItem("sastra_chat_sidebar_collapsed", sidebarOpen ? "0" : "1");
    } catch {
      /* storage can be unavailable in private mode */
    }
  }, [sidebarOpen]);

  const abortRef = useRef<AbortController | null>(null);
  // Bumped whenever the transcript is replaced (new chat, another conversation). A stream that
  // started before the switch must not append its remaining chunks to the new transcript.
  const streamEpochRef = useRef(0);
  /** End the in-flight answer for good: no further chunk of it may touch the transcript. */
  const stopStream = useCallback(() => {
    streamEpochRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);
  const lastRequestRef = useRef<{
    images: string[];
    workspaceFileIds: string[];
    attachedFileIds: string[];
    contextRefs: ContextRefPayload[];
    replyLanguage?: ReplyLanguage;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  // The slices key their storage on the address as the auth store holds it — trimmed and
  // lowercased. Passing any other spelling reads history from one key and writes it to another.
  const userEmail = currentUser?.email?.trim().toLowerCase() || "guest";

  // Isolate and synchronize chat history, saved conversations, and pins per user
  useEffect(() => {
    dispatch(switchUserChat(userEmail));
    dispatch(switchUserConversations(userEmail));
    dispatch(switchUserPins(userEmail));
  }, [userEmail, dispatch]);

  // After login (or switching user), restore the transcript from the server so
  // image attachments — stripped from the localStorage cache — reappear. Fetch
  // once per session; skip while streaming so a live reply isn't clobbered.
  const hydratedSessionRef = useRef<string | null>(null);
  const shouldHydrate = !!sessionId && !isStreaming && isAuthenticated;
  const { data: restored } = useGetMessagesQuery(sessionId ?? "", {
    skip: !shouldHydrate || hydratedSessionRef.current === sessionId,
  });
  useEffect(() => {
    if (restored && restored.session_id === sessionId && hydratedSessionRef.current !== sessionId) {
      hydratedSessionRef.current = sessionId;
      // Only replace when the server actually has turns (don't wipe a newer local cache).
      if (restored.messages.length > 0) {
        dispatch(setMessages(restored.messages));
      }
    }
  }, [restored, sessionId, dispatch]);

  const fontFamilyId = useSelector((s: RootState) => s.theme.fontFamilyId);
  const currentTheme = useSelector((s: RootState) => s.theme.current);

  // Sync white (light) / black (dark) background theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", currentTheme === "dark");
    root.classList.toggle("light", currentTheme === "light");
  }, [currentTheme]);

  // Synchronize dynamic Khmer typography across root and chat responses
  useEffect(() => {
    const fontPreset = getFontById(fontFamilyId);
    if (fontPreset) {
      document.documentElement.style.setProperty("--font-khmer", fontPreset.cssFamily);
    }
  }, [fontFamilyId]);

  useCheckHealthQuery(undefined, {
    pollingInterval: 30_000,
    refetchOnMountOrArgChange: true,
  });

  // Auto-scroll when new messages arrive without layout thrashing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (messages.length === 0) {
      el.scrollTop = 0; // the welcome screen starts at the top
      nearBottomRef.current = true;
      return;
    }
    const raf = requestAnimationFrame(() => {
      if (nearBottomRef.current) {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [messages]);

  // Keep the app launcher's "Recent" list current: save the conversation each time a
  // reply finishes (saveConversation updates the entry for this session in place).
  const wasStreamingRef = useRef(false);
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming && sessionId && messages.length > 0) {
      dispatch(saveConversation({ messages, sessionId, userEmail }));
    }
    wasStreamingRef.current = isStreaming;
  }, [isStreaming, messages, sessionId, userEmail, dispatch]);

  // Track scroll position for "scroll to bottom" button
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
          nearBottomRef.current = distanceFromBottom < 160;
          setShowScrollBtn(distanceFromBottom > 300);
          ticking = false;
        });
        ticking = true;
      }
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [route.name]);

  const handleSend = useCallback(
    /**
     * `docs` overrides the attached Files documents (picking one sends at once, before state updates).
     * `retry` answers the last message again (`regenerate`: replacing an answer that was given).
     * `replyLanguage` sets this reply's language (e.g. "translate into English" from a Khmer chat).
     */
    async (text: string, opts?: { docs?: MessageRef[]; retry?: boolean; regenerate?: boolean; replyLanguage?: ReplyLanguage; images?: string[] }) => {
      const trimmed = text.trim();
      // Retrying without a remembered request (e.g. after a reload): take what the last
      // message carried, so the new answer still sees its images and documents.
      const lastUser = [...messages].reverse().find((m) => m.role === "user");
      const previous = lastRequestRef.current ?? {
        images: (lastUser?.images ?? []).filter((src) => src.startsWith("data:")),
        workspaceFileIds: conversationDocIds(messages, []),
        attachedFileIds: (lastUser?.documents ?? []).filter((d) => refKind(d) === "doc").map((d) => d.id),
        contextRefs: conversationRefs(messages, lastUser?.documents ?? []),
      };
      const currentAttachments = opts?.retry ? previous.images : opts?.images ?? attachments.map((a) => a.dataUrl);
      // Documents attached now go on this message; ones sent earlier in the chat ride along too,
      // so follow-up questions are still answered from them.
      const newDocs = opts?.retry ? [] : opts?.docs ?? workspaceDocs;
      const workspaceFileIds = opts?.retry ? previous.workspaceFileIds : conversationDocIds(messages, newDocs);
      // Which of them came with this very message: a bare "summarise" then means that document.
      const attachedFileIds = opts?.retry ? previous.attachedFileIds : newDocs.filter((d) => refKind(d) === "doc").map((d) => d.id);
      // News stories and lessons picked with "@" ride along the same way.
      const contextRefs = opts?.retry ? previous.contextRefs : conversationRefs(messages, newDocs);
      const requestReplyLanguage = opts?.retry ? previous.replyLanguage ?? replyLanguage : opts?.replyLanguage ?? replyLanguage;

      if (!trimmed && currentAttachments.length === 0) return;
      if (!opts?.retry) lastRequestRef.current = { images: currentAttachments, workspaceFileIds, attachedFileIds, contextRefs, replyLanguage: opts?.replyLanguage };

      stopStream();
      const controller = new AbortController();
      abortRef.current = controller;
      const epoch = streamEpochRef.current;

      const now = Date.now();
      if (!opts?.retry) dispatch(
        addMessage({
          role: "user",
          content: trimmed,
          timestamp: new Date(now).toISOString(),
          images: currentAttachments.length > 0 ? currentAttachments : undefined,
          documents: newDocs.length > 0 ? newDocs : undefined,
        }),
      );

      // Sent: the input box empties, like it does for images. The documents now show on the
      // message itself and stay in this conversation's context (see conversationDocIds).
      dispatch(clearAttachments());
      if (!opts?.retry) dispatch(setWorkspaceDocs([]));

      if (!opts?.retry) dispatch(
        addMessage({
          role: "assistant",
          content: "",
          timestamp: new Date(now + 1).toISOString(),
        }),
      );
      else dispatch(clearLastAssistant());

      dispatch(setGenerationError(null));
      dispatch(setGenerationStopped(false));
      dispatch(setProcessingStage("thinking"));
      dispatch(setStreaming(true));

      // One store update per frame rather than per token: a fast stream was re-rendering the
      // whole transcript for every few characters. What is held back is flushed on done.
      let pending = "";
      let flushHandle = 0;
      const flushPending = () => {
        if (flushHandle) {
          cancelAnimationFrame(flushHandle);
          flushHandle = 0;
        }
        if (!pending) return;
        const text = pending;
        pending = "";
        dispatch(appendToLastAssistant(text));
      };

      try {
        const res = await fetch(`${API_BASE}/api/chat/stream`, {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          signal: controller.signal,
          body: JSON.stringify({
            message: trimmed,
            session_id: sessionId ?? undefined,
            images: currentAttachments,
            image_data: currentAttachments,
            provider: currentProvider || undefined,
            model: currentModel || undefined,
            use_tools: useTools,
            selected_document_ids: selectedDocs,
            document_ids: selectedDocs,
            workspace_file_ids: workspaceFileIds,
            attached_file_ids: attachedFileIds,
            context_refs: contextRefs,
            mode: currentMode,
            // "auto" = reply in the language the user wrote in (the backend matches it).
            response_language: requestReplyLanguage,
            custom_instructions: loadCustomInstructions() || undefined,
            regenerate: opts?.regenerate || undefined,
          }),
        });

        if (res.status === 401) {
          // Session expired or revoked: return to the login screen.
          dispatch(setStreaming(false));
          dispatch(logout());
          toast.error("Your session has expired. Please sign in again.");
          return;
        }

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          let errMsg = `HTTP ${res.status}`;
          if (errBody && errBody.detail) {
            if (typeof errBody.detail === "string") {
              errMsg = errBody.detail;
            } else if (Array.isArray(errBody.detail)) {
              errMsg = errBody.detail
                .map((d: any) => `${d.loc ? d.loc.slice(-1)[0] : "field"}: ${d.msg}`)
                .join(", ");
            } else {
              errMsg = JSON.stringify(errBody.detail);
            }
          }
          dispatch(setGenerationError(errMsg));
          dispatch(setStreaming(false));
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          dispatch(setGenerationError("Stream unavailable"));
          dispatch(setStreaming(false));
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let receivedText = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          // The conversation was switched or cleared while this chunk was in flight.
          if (streamEpochRef.current !== epoch) return;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const dataStr = line.slice(6).trim();
            if (!dataStr) continue;

            try {
              const data = JSON.parse(dataStr);
              if (data.session_id && !sessionId) {
                dispatch(setSessionId(data.session_id));
              }
              if (["preparing", "reading_document", "searching", "analyzing_document", "generating"].includes(data.stage)) {
                dispatch(setProcessingStage(data.stage));
              }
              if (data.error) {
                dispatch(setGenerationError(String(data.error)));
                dispatch(setStreaming(false));
                return;
              }
              const incomingText = data.content ?? data.token ?? data.text;
              if (typeof incomingText === "string" && incomingText.length > 0) {
                if (!receivedText) {
                  receivedText = true;
                  dispatch(setProcessingStage(null));
                }
                pending += incomingText;
                if (!flushHandle) flushHandle = requestAnimationFrame(flushPending);
              }
              if (data.tool_calls || data.citations) {
                dispatch(
                  setAssistantMeta({
                    tool_calls: data.tool_calls,
                    citations: data.citations,
                  }),
                );
              }
              if (data.done) {
                flushPending();
                if (typeof data.coarena_request_id === "string" && data.coarena_request_id) {
                  dispatch(setAssistantMeta({ coarena_request_id: data.coarena_request_id }));
                }
                if (!receivedText) dispatch(setGenerationError("No response was returned. Please try again."));
                dispatch(setStreaming(false));
              }
            } catch {
              // Ignore malformed chunks
            }
          }
        }
      } catch (err: unknown) {
        if ((err as { name?: string }).name !== "AbortError") {
          dispatch(setGenerationError("Connection error. Please check backend server."));
        }
      } finally {
        // A transcript that replaced this one owns the state now: no chunk of this answer, and
        // no "done" for a newer stream, may be written over it.
        if (streamEpochRef.current === epoch) {
          flushPending();
          dispatch(setStreaming(false));
          dispatch(persistChat());
        }
      }
    },
    [dispatch, sessionId, attachments, currentProvider, currentModel, useTools, selectedDocs, workspaceDocs, messages, currentMode, replyLanguage, stopStream],
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    dispatch(setGenerationStopped(true));
    dispatch(setStreaming(false));
  }, [dispatch]);

  const handleRetry = useCallback(() => {
    if (isStreaming || (!generationError && !generationStopped) || messages.at(-1)?.role !== "assistant") return;
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    if (lastUser) void handleSend(lastUser.content, { retry: true });
  }, [isStreaming, generationError, generationStopped, messages, handleSend]);

  // A new answer to the last message, replacing the one given (the server drops the old one too).
  const handleRegenerate = useCallback(() => {
    if (isStreaming || messages.at(-1)?.role !== "assistant") return;
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    if (lastUser) void handleSend(lastUser.content, { retry: true, regenerate: true });
  }, [isStreaming, messages, handleSend]);

  const handleNewChat = useCallback(async () => {
    stopStream();
    if (messages.length > 0) {
      dispatch(
        saveConversation({
          messages,
          sessionId,
          userEmail,
        }),
      );
      if (sessionId) {
        clearSession(sessionId).catch(() => {});
      }
    }
    dispatch(resetChat(userEmail));
    dispatch(setMode("chat"));
    dispatch(closeDock());
    navigate({ name: "chat" });
    toast.success("New chat started", { duration: 2000 });
  }, [dispatch, sessionId, clearSession, messages, userEmail, stopStream]);

  const handleOpenConversation = useCallback(
    (conv: SavedConversation) => {
      stopStream();
      dispatch(resetChat());
      if (conv.sessionId) dispatch(setSessionId(conv.sessionId));
      dispatch(setMessages(conv.messages));
      navigate({ name: "chat" });
      if (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(max-width: 1023px)").matches
      ) {
        setSidebarOpen(false);
      }
    },
    [dispatch, stopStream],
  );

  const handleNewChatRef = useRef(handleNewChat);
  handleNewChatRef.current = handleNewChat;

  const handleSendRef = useRef(handleSend);
  handleSendRef.current = handleSend;

  useEffect(() => {
    function handleAsk(e: CustomEvent) {
      const { prompt } = e.detail;
      handleSendRef.current(prompt);
    }
    function handleNewChatFromMenu() {
      handleNewChatRef.current();
    }
    window.addEventListener("cambo-ask", handleAsk as EventListener);
    window.addEventListener("cambo-new-chat", handleNewChatFromMenu);
    return () => {
      window.removeEventListener("cambo-ask", handleAsk as EventListener);
      window.removeEventListener("cambo-new-chat", handleNewChatFromMenu);
    };
  }, []);

  // Global shortcuts: Ctrl+K search and commands, Ctrl+N new chat, Ctrl+B sidebar.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (key === "n") {
        e.preventDefault();
        handleNewChatRef.current();
      } else if (key === "b") {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      }
    };
    // Capture phase, so the shortcuts work even while an input has focus.
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const scrollToBottom = () => {
    nearBottomRef.current = true;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  };

  // Protected Route: If not authenticated, require login first!
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-basalt">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: "rgb(var(--sa-surface))",
              color: "rgb(var(--sa-ink))",
              border: "1px solid rgb(var(--sa-line-strong))",
              borderRadius: "14px",
              fontSize: "13px",
              padding: "12px 16px",
            },
            success: { iconTheme: { primary: "#D4AF37", secondary: "#16120C" } },
            error: { iconTheme: { primary: "#ef4444", secondary: "#fff" } },
          }}
        />
        <Suspense fallback={<PageFallback />}>
          <LoginPage mode={route.name === "signup" ? "signup" : "signin"} />
        </Suspense>
      </div>
    );
  }

  // Signing in from #/signup or #/signin lands on the chat, not a blank auth route.
  const isChat = route.name === "chat" || route.name === "signin" || route.name === "signup";
  const hasDocumentAccess =
    currentUser?.role === "admin" || currentUser?.role === "guest" || currentUser?.subscription_status === "active";
  const composer = (
    <ChatInput
      onSend={handleSend}
      onStop={handleStop}
      disabled={isStreaming}
      isStreaming={isStreaming}
    />
  );
  const homeComposer = (
    <ChatInput
      onSend={handleSend}
      onStop={handleStop}
      disabled={isStreaming}
      isStreaming={isStreaming}
      variant="home"
    />
  );
  const conversationTitle = (() => {
    const firstUser = messages.find((m) => m.role === "user" && m.content?.trim());
    return firstUser ? firstUser.content.trim() : "New conversation";
  })();

  return (
    <StreamStopContext.Provider value={stopStream}>
      <div className="relative flex h-dvh max-h-dvh w-full max-w-full overflow-hidden bg-basalt text-foreground">
        <Toaster
          position="bottom-right"
          gutter={12}
          containerStyle={{ bottom: 24, right: 24 }}
          toastOptions={{
            duration: 3000,
            style: {
              background: "rgb(var(--sa-surface))",
              color: "rgb(var(--sa-ink))",
              border: "1px solid rgb(var(--sa-line-strong))",
              borderRadius: "14px",
              fontSize: "13px",
              padding: "12px 16px",
            },
            success: { iconTheme: { primary: "#D4AF37", secondary: "#16120C" } },
            error: { iconTheme: { primary: "#ef4444", secondary: "#fff" } },
          }}
        />
        {route.name !== "edit" && <NotificationCenter userId={currentUser?.id ?? null} />}

        <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
          {route.name === "edit" && !hasDocumentAccess && (
            <>
              <div className="relative min-h-0 flex-1 opacity-40 blur-sm pointer-events-none">
                <Suspense fallback={<PageFallback />}>
                  <EditorView key={route.fileId} fileId={route.fileId} />
                </Suspense>
              </div>
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
                <div className="max-h-[85vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-black/10 bg-[rgb(var(--sa-glass)/0.92)] shadow-2xl backdrop-blur-xl dark:border-white/10">
                  <Suspense fallback={<PageFallback />}>
                    <SubscriptionPage />
                  </Suspense>
                </div>
              </div>
            </>
          )}

          {route.name === "edit" && hasDocumentAccess && (
            <div className="relative min-h-0 flex-1">
              <Suspense fallback={<PageFallback />}>
                <EditorView key={route.fileId} fileId={route.fileId} />
              </Suspense>
            </div>
          )}

          {/* My files (the chat stays mounted underneath, so its scroll state survives) */}
          {route.name === "files" && !hasDocumentAccess && (
            <>
              <div className="relative min-h-0 flex-1 opacity-40 blur-sm pointer-events-none">
                <Suspense fallback={<PageFallback />}>
                  <FilesView folderId={route.folderId} />
                </Suspense>
              </div>
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
                <div className="max-h-[85vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-black/10 bg-[rgb(var(--sa-glass)/0.92)] shadow-2xl backdrop-blur-xl dark:border-white/10">
                  <Suspense fallback={<PageFallback />}>
                    <SubscriptionPage />
                  </Suspense>
                </div>
              </div>
            </>
          )}

          {route.name === "files" && hasDocumentAccess && (
            <div className="relative min-h-0 flex-1">
              <Suspense fallback={<PageFallback />}>
                <FilesView folderId={route.folderId} />
              </Suspense>
            </div>
          )}

          {route.name === "learn" && (
            <div className="relative min-h-0 flex-1 bg-basalt">
              <Suspense fallback={<PageFallback />}>
                <LearningView major={route.major} topic={route.topic} code={route.code} />
              </Suspense>
            </div>
          )}

          {route.name === "news" && (
            <div className="relative min-h-0 flex-1 bg-basalt">
              <Suspense fallback={<PageFallback />}>
                <NewsView />
              </Suspense>
            </div>
          )}

          {route.name === "subscription" && (
            <div className="relative min-h-0 flex-1 bg-basalt">
              <Suspense fallback={<PageFallback />}>
                <SubscriptionPage />
              </Suspense>
            </div>
          )}

          {route.name === "settings" && (
            <div className="relative min-h-0 flex-1 bg-basalt">
              <Suspense fallback={<PageFallback />}>
                <SettingsPage tab={route.tab} />
              </Suspense>
            </div>
          )}

          {isChat && (
            <div className="relative flex min-h-0 flex-1 overflow-hidden">
              {messages.length > 0 && sidebarOpen && (
                <div
                  aria-hidden="true"
                  onClick={() => setSidebarOpen(false)}
                  className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] lg:hidden"
                />
              )}
              {messages.length > 0 && sidebarOpen && (
                <ChatSidebar
                  className="max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:shadow-2xl"
                  onCollapse={() => setSidebarOpen(false)}
                  activeSessionId={sessionId}
                  activeTitle={conversationTitle}
                  hasActiveConversation={messages.length > 0}
                  onNewChat={handleNewChat}
                  onOpenConversation={handleOpenConversation}
                />
              )}
              <div className="relative flex min-w-0 flex-1 flex-col">
                {messages.length > 0 && !sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    aria-label={t.nav.expandSidebar}
                    title={t.nav.expandSidebar}
                    className="absolute left-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/80 text-stone-600 backdrop-blur-md transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
                  >
                    <PanelLeft className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                )}
                <div
                  ref={scrollRef}
                  className={
                    messages.length === 0
                      ? "relative min-h-0 flex-1 overflow-y-auto scrollbar-thin bg-[#FAF8F5] dark:bg-[#0B0D0A]"
                      : "relative min-h-0 flex-1 overflow-y-auto scrollbar-thin px-3 pb-4 sm:px-6"
                  }
                >
                  {messages.length === 0 ? (
                    <WelcomeScreen composer={homeComposer} />
                  ) : (
                    <ChatContainer
                      messages={messages}
                      isStreaming={isStreaming}
                      processingStage={processingStage}
                      generationError={generationError}
                      generationStopped={generationStopped}
                      onRetry={handleRetry}
                      onRegenerate={handleRegenerate}
                    />
                  )}
                </div>

                {showScrollBtn && messages.length > 0 && (
                  <button
                    type="button"
                    onClick={scrollToBottom}
                    className="absolute bottom-32 left-1/2 z-30 -translate-x-1/2 rounded-full border border-line-strong bg-surface/95 px-3 py-1.5 text-xs font-medium text-stone-900 backdrop-blur-md transition-colors hover:border-gold/70 dark:text-stone-100 cursor-pointer"
                    title={t.a11y.scrollToBottom}
                    aria-label={t.a11y.scrollToBottom}
                  >
                    <span aria-hidden="true">↓</span>
                  </button>
                )}

                {/* Once there are messages the composer returns to the bottom edge. */}
                {messages.length > 0 && composer}
              </div>
            </div>
          )}
        </div>

        {/* Tools sit beside the conversation, never over it. */}
        {isChat && <Dock messages={messages} />}

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onStopStream={stopStream} />
        <LazyAuthModal />
      </div>
    </StreamStopContext.Provider>
  );
}
