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
import ProfileAvatarButton from "./ProfileAvatarButton";
import SastraLogo from "./SastraLogo";
import HeritageBackground from "./HeritageBackground";

interface WelcomeScreenProps {
  /** The composer, rendered here so the empty state is the place you start typing. */
  composer?: ReactNode;
}

type ShortcutId = "files" | "learn" | "news" | "images" | "brainstorm";

const SHORTCUT_STORAGE_KEY = "sastra_home_shortcuts";
const ALL_SHORTCUTS: readonly ShortcutId[] = ["files", "learn", "news", "images", "brainstorm"];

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
 * The empty home state: a bright, quiet canvas with a top-right nav, the Sastra
 * emblem and greeting, a clean pill composer, and quick-action chips.
 */
export default memo(function WelcomeScreen({ composer }: WelcomeScreenProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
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

  const navLinks: { key: string; label: string; to: Parameters<typeof navigate>[0] }[] = [
    { key: "files", label: t.files.navMyFiles, to: { name: "files" } },
    { key: "learn", label: t.nav.learning, to: { name: "learn" } },
    ...(canSeeNews ? [{ key: "news", label: t.nav.news, to: { name: "news" } as const }] : []),
  ];

  return (
    <div className="relative flex min-h-full w-full flex-col overflow-x-hidden bg-[#FAF8F5] dark:bg-[#0B0D0A]">
      {/* Warm golden aura behind the hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 dark:hidden"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(242, 194, 114, 0.25) 0%, rgba(250, 248, 245, 0) 62%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 hidden dark:block"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(212, 167, 90, 0.16) 0%, rgba(11, 13, 10, 0) 62%)",
        }}
      />
      <HeritageBackground />

      {/* Floating top-right navigation, no topbar */}
      <nav className="absolute right-4 top-4 z-20 flex items-center gap-4 text-sm font-medium text-stone-600 dark:text-zinc-300 sm:right-6 sm:top-5 sm:gap-6">
        {navLinks.map((link) => (
          <a
            key={link.key}
            href={`#/${link.key}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(link.to);
            }}
            className="text-[13px] font-medium text-stone-600 transition-colors hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-zinc-300 dark:hover:text-white sm:text-sm"

          >
            {link.label}
          </a>
        ))}
        <ProfileAvatarButton className="h-8 w-8 text-[11px]" />
      </nav>

      {/* Center hero */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[52rem] flex-col items-center justify-center px-4 pb-16 pt-24">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute h-24 w-40 rounded-full bg-amber-400/20 blur-3xl dark:bg-amber-400/10"
          />
          <SastraLogo className="relative" />
        </div>
        {composer && <div className="mt-6 w-full sm:mt-7">{composer}</div>}

        {/* Quick-action pills */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {quickActions.map(({ id, label, icon: Icon, run }) => (
            <button
              key={id}
              type="button"
              onClick={run}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E6D8C3] bg-[#FAF6EE] px-3.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-[#F3EAD8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.09] cursor-pointer"
            >
              <Icon className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {/* Pinned shortcuts + Add shortcut */}
        <div ref={shortcutRootRef} className="relative mt-6 flex flex-col items-center">
          <div className="flex flex-wrap items-start justify-center gap-5">
            {pinnedShortcuts.map((id) => {
              const { label, icon: Icon } = shortcutMeta[id];
              return (
                <div key={id} className="flex w-[74px] flex-col items-center">
                  <button
                    type="button"
                    onClick={() => runShortcut(id)}
                    aria-label={label}
                    title={label}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-xs transition hover:border-[#D4A75A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:border-amber-400/60 cursor-pointer"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="mt-1.5 max-w-full truncate text-center text-[11px] text-stone-600 dark:text-zinc-400">
                    {label}
                  </span>
                </div>
              );
            })}

            <div className="flex w-[74px] flex-col items-center">
              <button
                type="button"
                onClick={() => setShortcutPickerOpen((open) => !open)}
                aria-label={t.welcome.addShortcut}
                title={t.welcome.addShortcut}
                aria-haspopup="dialog"
                aria-expanded={shortcutPickerOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-stone-300 bg-white text-stone-600 transition hover:border-[#D4A75A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-white/20 dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:border-amber-400/60 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="mt-1.5 text-center text-[11px] text-stone-600 dark:text-zinc-400">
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
