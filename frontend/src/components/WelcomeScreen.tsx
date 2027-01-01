import { lazy, memo, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Check,
  FileText,
  FolderOpen,
  GraduationCap,
  Image as ImageIcon,
  Lightbulb,
  Newspaper,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";
import { navigate } from "../lib/route";
import { cn } from "../lib/utils";
import { setMode } from "../features/modes/modesSlice";
import ProfileAvatarButton from "./ProfileAvatarButton";
import SastraLogo from "./SastraLogo";
import SastraWaveBackground from "./SastraWaveBackground";

const SubscriptionPage = lazy(() => import("../features/subscription/SubscriptionPage"));

interface WelcomeScreenProps {
  /** The composer, rendered here so the empty state is the place you start typing. */
  composer?: ReactNode;
}

type ShortcutId = "files" | "learn" | "news" | "images" | "brainstorm";

const SHORTCUT_STORAGE_KEY = "sastra_home_shortcuts";
const ALL_SHORTCUTS: readonly ShortcutId[] = ["learn", "files", "news", "images", "brainstorm"];

function loadShortcuts(): ShortcutId[] {
  try {
    const stored = localStorage.getItem(SHORTCUT_STORAGE_KEY);
    // First visit: show the full row of shortcuts, as the home canvas expects.
    if (stored === null) return [...ALL_SHORTCUTS];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is ShortcutId => ALL_SHORTCUTS.includes(id as ShortcutId));
  } catch {
    return [];
  }
}

function emitDraft(text: string) {
  window.dispatchEvent(new CustomEvent("cambo-draft", { detail: { text } }));
}

/**
 * The empty home state: a gold Khmer wave motif, a centered Sastra wordmark,
 * and a compact glass composer with quick-action shortcuts.
 */
export default memo(function WelcomeScreen({ composer }: WelcomeScreenProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { isAuthenticated, isGuest, user } = useSelector((s: RootState) => s.auth);
  const canSeeNews = isAuthenticated && !isGuest;
  const hasDocumentAccess =
    user?.role === "admin" || user?.role === "guest" || user?.subscription_status === "active";

  const [shortcuts, setShortcuts] = useState<ShortcutId[]>(loadShortcuts);
  const [shortcutPickerOpen, setShortcutPickerOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const shortcutRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(shortcuts));
    } catch {
      /* storage can be unavailable in private mode */
    }
  }, [shortcuts]);

  useEffect(() => {
    if (!shortcutPickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (shortcutRootRef.current && !shortcutRootRef.current.contains(e.target as Node)) {
        setShortcutPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShortcutPickerOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [shortcutPickerOpen]);

  useEffect(() => {
    if (!subscriptionOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSubscriptionOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [subscriptionOpen]);

  const runShortcut = (id: ShortcutId) => {
    if (id === "files") {
      if (hasDocumentAccess) return navigate({ name: "files" });
      setSubscriptionOpen(true);
      return;
    }
    if (id === "learn") return navigate({ name: "learn" });
    if (id === "news") return navigate({ name: "news" });
    if (id === "images") {
      dispatch(setMode("image"));
      emitDraft(t.welcome.quickActions.imagePrompt);
      return;
    }
    dispatch(setMode("chat"));
    emitDraft(t.welcome.quickActions.brainstormPrompt);
  };

  const shortcutMeta: Record<ShortcutId, { label: string; icon: typeof FolderOpen; pro?: boolean }> = {
    files: { label: t.files.navMyFiles, icon: FolderOpen, pro: true },
    learn: { label: t.nav.learning, icon: GraduationCap },
    news: { label: t.nav.news, icon: Newspaper },
    images: { label: t.welcome.quickActions.createImages, icon: ImageIcon },
    brainstorm: { label: t.welcome.quickActions.brainstorm, icon: Lightbulb },
  };
  const availableShortcuts = ALL_SHORTCUTS.filter((id) => id !== "news" || canSeeNews);
  const pinnedShortcuts = shortcuts.filter((id) => id !== "news" || canSeeNews);

  const toggleShortcut = (id: ShortcutId) => {
    setShortcuts((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const quickActions: { id: string; label: string; icon: typeof FolderOpen; run: () => void }[] = [
    {
      id: "images",
      label: t.welcome.quickActions.createImages,
      icon: ImageIcon,
      run: () => runShortcut("images"),
    },
    {
      id: "files",
      label: t.welcome.quickActions.askAboutFiles,
      icon: FileText,
      run: () => {
        dispatch(setMode("chat"));
        emitDraft("@");
      },
    },
    {
      id: "brainstorm",
      label: t.welcome.quickActions.brainstorm,
      icon: Lightbulb,
      run: () => runShortcut("brainstorm"),
    },
  ];

  return (
    <div className="relative flex min-h-full w-full flex-col overflow-x-hidden bg-[#F3EDE2] dark:bg-[#08090D]">
      {/* Warm golden aura behind the hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 dark:hidden"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(242, 194, 114, 0.3) 0%, rgba(243, 237, 226, 0) 62%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 hidden dark:block"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(212, 167, 90, 0.16) 0%, rgba(8, 9, 13, 0) 62%)",
        }}
      />
      <SastraWaveBackground />

      {/* Compact account actions beside the profile */}
      <nav className="absolute right-3 top-3 z-20 flex items-center gap-2 text-sm font-medium text-stone-600 dark:text-zinc-300 sm:right-4 sm:top-4">
        <button
          type="button"
          onClick={() => setSubscriptionOpen(true)}
          aria-label={t.nav.upgrade}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#C9A45C]/45 bg-[#FFF9ED]/80 px-2.5 text-xs font-semibold text-stone-700 shadow-sm backdrop-blur-md transition hover:border-[#D4AF37]/70 hover:bg-[#F3EAD8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-[#D4AF37]/35 dark:bg-[#161513]/85 dark:text-[#F3D789] dark:hover:bg-[#D4AF37]/10 sm:h-9 sm:px-3"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          {t.nav.upgrade}
        </button>
        <ProfileAvatarButton className="h-8 w-8 text-[11px]" showNotificationsTrigger />
      </nav>

      {/* Center hero */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[40rem] flex-col items-center justify-center px-4 pb-16 pt-24 md:w-[min(max(40vw,30rem),40rem)]">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute h-24 w-48 rounded-full bg-amber-400/20 blur-3xl dark:bg-amber-400/10"
          />
          <SastraLogo className="welcome-sastra-logo relative" />
        </div>
        {composer && <div className="mt-6 w-full">{composer}</div>}

        {/* Quick-action pills */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
          {quickActions.map(({ id, label, icon: Icon, run }) => (
            <button
              key={id}
              type="button"
              onClick={run}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A45C]/40 bg-[#FFFDF8]/80 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur-sm transition hover:bg-[#F3EAD8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-[#D4AF37]/30 dark:bg-black/35 dark:text-zinc-100 dark:hover:bg-white/[0.08] cursor-pointer"
            >
              <Icon className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {/* Pinned shortcuts + Add shortcut */}
        <div ref={shortcutRootRef} className="relative mt-5 flex flex-col items-center">
          <div className="flex flex-wrap items-start justify-center gap-x-0 gap-y-5 sm:gap-x-1 md:gap-x-2">
            {pinnedShortcuts.map((id) => {
              const { label, icon: Icon, pro } = shortcutMeta[id];
              return (
                <div key={id} className="flex w-[54px] flex-col items-center sm:w-[58px] md:w-16">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => runShortcut(id)}
                      aria-label={label}
                      title={label}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C9A45C]/70 bg-[radial-gradient(circle_at_30%_25%,#FFF9EE,#EFE0C2)] text-[#B48A3C] shadow-[0_0_0_3px_rgba(212,167,90,0.10),0_4px_14px_rgba(184,146,88,0.18)] transition hover:border-[#D4A75A] hover:shadow-[0_0_0_4px_rgba(212,167,90,0.18),0_6px_18px_rgba(184,146,88,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-[#C9A45C]/60 dark:bg-[radial-gradient(circle_at_30%_25%,#3B3420,#211D12)] dark:text-[#E7C27A] dark:shadow-[0_0_0_3px_rgba(212,167,90,0.08),0_0_18px_rgba(212,167,90,0.2)] dark:hover:border-[#E7C27A]/80 dark:hover:shadow-[0_0_0_4px_rgba(212,167,90,0.14),0_0_22px_rgba(212,167,90,0.32)] cursor-pointer sm:h-11 sm:w-11 md:h-12 md:w-12"
                    >
                      <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
                    </button>
                    {pro && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-3 -top-1 rounded-full border border-[#F5E3B8] bg-gradient-to-b from-[#F3D592] to-[#DFAF5A] px-1.5 py-[2px] text-[8px] font-bold leading-none tracking-[0.08em] text-[#3B2A0C] shadow-[0_2px_6px_rgba(184,146,88,0.45)] sm:text-[9px]"
                      >
                        PRO
                      </span>
                    )}
                  </div>
                  <span className="mt-2 max-w-full whitespace-nowrap text-center text-[9px] font-medium text-stone-700 dark:text-zinc-200 sm:text-[10px]">
                    {label}
                  </span>
                </div>
              );
            })}

            <div className="flex w-[54px] flex-col items-center sm:w-[58px] md:w-16">
              <button
                type="button"
                onClick={() => setShortcutPickerOpen((open) => !open)}
                aria-label={t.welcome.addShortcut}
                title={t.welcome.addShortcut}
                aria-haspopup="dialog"
                aria-expanded={shortcutPickerOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-[#C9A45C]/60 bg-transparent text-[#B48A3C] transition hover:border-[#D4A75A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-[#C9A45C]/40 dark:text-[#E7C27A] dark:hover:border-[#E7C27A]/70 cursor-pointer sm:h-11 sm:w-11 md:h-12 md:w-12"
              >
                <Plus className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
              <span className="mt-2 whitespace-nowrap text-center text-[9px] font-medium text-stone-700 dark:text-zinc-200 sm:text-[10px]">
                {t.welcome.addShortcut}
              </span>
            </div>
          </div>

          {shortcutPickerOpen && (
            <div
              role="dialog"
              aria-label={t.welcome.addShortcut}
              className="absolute top-full z-40 mt-2 w-60 rounded-2xl border border-line-strong bg-surface p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.18)] dark:border-white/10"
            >
              <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400 dark:text-zinc-500">
                {t.welcome.addShortcut}
              </p>
              {availableShortcuts.map((id) => {
                const { label, icon: Icon } = shortcutMeta[id];
                const pinned = shortcuts.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={pinned}
                    onClick={() => toggleShortcut(id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 cursor-pointer",
                      pinned
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-stone-700 dark:text-zinc-300",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{label}</span>
                    {pinned && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {subscriptionOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-md"
          onClick={() => setSubscriptionOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.subscription}
            className="relative max-h-[85vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-black/10 bg-[rgb(var(--sa-glass)/0.92)] shadow-2xl backdrop-blur-xl dark:border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSubscriptionOpen(false)}
              aria-label={t.common.close}
              title={t.common.close}
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white/70 text-stone-600 transition hover:bg-white hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <Suspense fallback={null}>
              <SubscriptionPage />
            </Suspense>
          </div>
        </div>
      )}

    </div>
  );
});
