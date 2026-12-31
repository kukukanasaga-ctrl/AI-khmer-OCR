import { memo, useEffect, useRef, useState, type ReactNode } from "react";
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
} from "lucide-react";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";
import { navigate } from "../lib/route";
import { cn } from "../lib/utils";
import { setMode } from "../features/modes/modesSlice";
import { setAuthModalOpen } from "../features/auth/authSlice";
import AppLauncher from "./AppLauncher";

interface WelcomeScreenProps {
  /** The composer, rendered here so the empty state is the place you start typing. */
  composer?: ReactNode;
}

type ShortcutId = "files" | "learn" | "news" | "images" | "brainstorm";

const SHORTCUT_STORAGE_KEY = "sastra_home_shortcuts";
const ALL_SHORTCUTS: readonly ShortcutId[] = ["files", "learn", "news", "images", "brainstorm"];

function loadShortcuts(): ShortcutId[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHORTCUT_STORAGE_KEY) || "[]");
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
 * The empty home state: a bright, quiet canvas with a top-right nav, the Sastra
 * emblem and greeting, a clean pill composer, and quick-action chips.
 */
export default memo(function WelcomeScreen({ composer }: WelcomeScreenProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const user = useSelector((s: RootState) => s.auth.user);
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const firstName = user?.name?.split(" ")[0];
  const canSeeNews = isAuthenticated && !isGuest;

  const [shortcuts, setShortcuts] = useState<ShortcutId[]>(loadShortcuts);
  const [shortcutPickerOpen, setShortcutPickerOpen] = useState(false);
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

  const runShortcut = (id: ShortcutId) => {
    if (id === "files") return navigate({ name: "files" });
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

  const shortcutMeta: Record<ShortcutId, { label: string; icon: typeof FolderOpen }> = {
    files: { label: t.files.navMyFiles, icon: FolderOpen },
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

  const initials =
    (user?.name || "")
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";

  const openProfile = () => {
    if (!isAuthenticated || isGuest) {
      dispatch(setAuthModalOpen(true));
      return;
    }
    navigate({ name: "settings", tab: "account" });
  };

  const navLinks: { key: string; label: string; to: Parameters<typeof navigate>[0] }[] = [
    { key: "files", label: t.files.navMyFiles, to: { name: "files" } },
    { key: "learn", label: t.nav.learning, to: { name: "learn" } },
    ...(canSeeNews ? [{ key: "news", label: t.nav.news, to: { name: "news" } as const }] : []),
  ];

  return (
    <div className="relative flex min-h-full w-full flex-col overflow-hidden bg-white dark:bg-[#0B0D0A]">
      {/* Very subtle warm ambient light behind the hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 46% at 50% 28%, rgba(245,158,11,0.13) 0%, rgba(251,191,36,0.055) 38%, rgba(255,255,255,0) 72%)",
        }}
      />

      {/* Top-right navigation */}
      <nav className="absolute inset-x-0 top-0 z-30 flex items-center justify-end gap-0.5 px-3 py-3 sm:gap-1.5 sm:px-6 sm:py-4">
        {navLinks.map((link) => (
          <a
            key={link.key}
            href={`#/${link.key}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(link.to);
            }}
            className="rounded-full px-2.5 py-1.5 text-[13px] font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white sm:px-3 sm:text-sm"
          >
            {link.label}
          </a>
        ))}
        <AppLauncher className="ml-1" menuAlign="right" plain />
        <button
          type="button"
          onClick={openProfile}
          aria-label={t.topbar.account}
          title={user?.name || t.profile.guestUser}
          className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-stone-200 bg-gradient-to-br from-amber-100 to-amber-300 text-[12px] font-bold text-amber-900 shadow-sm transition-shadow hover:ring-2 hover:ring-amber-300/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-white/10 dark:from-amber-700 dark:to-amber-900 dark:text-amber-50 cursor-pointer"
        >
          {user?.avatar ? (
            <img src={user.avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden="true">{initials}</span>
          )}
        </button>
      </nav>

      {/* Center hero */}
      <div className="relative z-10 mx-auto flex w-full max-w-[52rem] flex-1 flex-col items-center justify-center px-4 pb-[12vh] pt-24 sm:px-6">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-amber-400/25 blur-2xl"
          />
          <img
            src="/images/khmer-assets/khmer-medallion-lotus-4.webp"
            alt=""
            className="relative h-14 w-14 object-contain drop-shadow-[0_6px_18px_rgba(245,158,11,0.35)]"
          />
        </div>
        <h1 className="mt-4 text-center font-heading text-[28px] font-bold leading-snug tracking-tight text-stone-900 dark:text-white dark:drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)] sm:text-[34px]">
          {t.welcome.greeting}
          {firstName && (
            <>
              , <span className="text-amber-500">{firstName}</span>
            </>
          )}
        </h1>

        {composer && <div className="mt-7 w-full sm:mt-8">{composer}</div>}

        {/* Quick-action chips */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {quickActions.map(({ id, label, icon: Icon, run }) => (
            <button
              key={id}
              type="button"
              onClick={run}
              className="inline-flex items-center gap-2 rounded-full border border-stone-200/80 bg-[#FBF6EC] px-4 py-2 text-[13px] font-medium text-stone-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-amber-200 hover:bg-[#F8F1E2] hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.09] dark:hover:text-white cursor-pointer"
            >
              <Icon className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {/* Pinned shortcuts + Add shortcut */}
        <div ref={shortcutRootRef} className="relative mt-8 flex flex-col items-center">
          <div className="flex flex-wrap items-start justify-center gap-4">
            {pinnedShortcuts.map((id) => {
              const { label, icon: Icon } = shortcutMeta[id];
              return (
                <div key={id} className="flex w-[74px] flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => runShortcut(id)}
                    aria-label={label}
                    title={label}
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-600 shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:text-amber-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:border-amber-400/50 dark:hover:text-amber-300 cursor-pointer"
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span className="max-w-full truncate text-center text-[11px] text-stone-600 dark:text-zinc-400">
                    {label}
                  </span>
                </div>
              );
            })}

            <div className="flex w-[74px] flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShortcutPickerOpen((open) => !open)}
                aria-label={t.welcome.addShortcut}
                title={t.welcome.addShortcut}
                aria-haspopup="dialog"
                aria-expanded={shortcutPickerOpen}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-stone-300 bg-white/70 text-stone-500 transition-colors hover:border-amber-400 hover:bg-white hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-white/20 dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:border-amber-400/60 dark:hover:text-amber-300 cursor-pointer"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="text-center text-[11px] text-stone-500 dark:text-zinc-500">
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
    </div>
  );
});
