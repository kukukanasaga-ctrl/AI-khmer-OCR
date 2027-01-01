import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Bell,
  Check,
  ChevronLeft,
  Globe2,
  Moon,
  Settings,
  Sun,
} from "lucide-react";
import type { RootState } from "../store";
import { navigate } from "../lib/route";
import { setAuthModalOpen } from "../features/auth/authSlice";
import { setReplyLanguage, setResponseLanguage } from "../features/chat/chatSlice";
import { toggleTheme } from "../features/theme/themeSlice";
import { useGetNotificationsQuery } from "../features/notifications/notificationsApi";
import NotificationCenter from "../features/notifications/NotificationCenter";
import { SUPPORTED_LANGUAGES } from "./LanguageDropdown";
import { useTranslation } from "../i18n/useTranslation";
import { cn } from "../lib/utils";

interface ProfileAvatarButtonProps {
  className?: string;
  showNotificationsTrigger?: boolean;
}

/** The circular profile avatar and its account, language, theme, and notification menu. */
export default function ProfileAvatarButton({
  className,
  showNotificationsTrigger = false,
}: ProfileAvatarButtonProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { user, isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const interfaceLanguage = useSelector((s: RootState) => s.chat.responseLanguage || "en");
  const replyLanguage = useSelector((s: RootState) => s.chat.replyLanguage || "auto");
  const theme = useSelector((s: RootState) => s.theme.current);
  const userId = isAuthenticated && !isGuest ? user?.id ?? null : null;
  const { data: notificationData } = useGetNotificationsQuery(userId ?? "", {
    skip: !userId,
    pollingInterval: 60_000,
    refetchOnFocus: true,
  });
  const unreadCount = notificationData?.unread_count ?? 0;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMenuMounted, setIsMenuMounted] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const [areNotificationsOpen, setAreNotificationsOpen] = useState(false);
  const [languagePosition, setLanguagePosition] = useState<{ left: number; top: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const notificationTriggerRef = useRef<HTMLButtonElement>(null);
  const languageTriggerRef = useRef<HTMLButtonElement>(null);
  const languageFlyoutRef = useRef<HTMLDivElement>(null);

  const closeNotifications = useCallback(() => setAreNotificationsOpen(false), []);

  useEffect(() => {
    if (!isMenuOpen) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        languageFlyoutRef.current?.contains(target)
      ) {
        return;
      }
      setIsMenuOpen(false);
      setIsLanguageOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsMenuOpen(false);
      setIsLanguageOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  useLayoutEffect(() => {
    if (!isLanguageOpen) {
      setLanguagePosition(null);
      return;
    }

    const updatePosition = () => {
      const trigger = languageTriggerRef.current?.getBoundingClientRect();
      const flyout = languageFlyoutRef.current?.getBoundingClientRect();
      if (!trigger || !flyout) return;

      const margin = 12;
      const left = Math.max(margin, trigger.left - flyout.width - 8);
      const top = Math.max(
        margin,
        Math.min(trigger.top, window.innerHeight - flyout.height - margin),
      );
      setLanguagePosition({ left, top });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    document.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("scroll", updatePosition, true);
    };
  }, [interfaceLanguage, isLanguageOpen, replyLanguage]);

  const openAccountFeature = () => {
    if (!isAuthenticated || isGuest) {
      dispatch(setAuthModalOpen(true));
      setIsMenuOpen(false);
      setIsLanguageOpen(false);
      return false;
    }
    return true;
  };

  const openNotifications = () => {
    if (!openAccountFeature()) return;
    setIsMenuOpen(false);
    setIsLanguageOpen(false);
    setAreNotificationsOpen(true);
  };

  const toggleMenu = () => {
    setAreNotificationsOpen(false);
    setIsLanguageOpen(false);
    if (isMenuOpen) {
      setIsMenuOpen(false);
    } else {
      setIsMenuMounted(true);
      setIsMenuOpen(true);
    }
  };

  const initials =
    (user?.name || "")
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";
  const p = t.settings.prefs;
  const displayLanguageLabel = t.topbar.displayLanguage;
  const optionClass =
    "flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50";

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-2">
      {showNotificationsTrigger && (
        <button
          ref={notificationTriggerRef}
          type="button"
          onClick={openNotifications}
          aria-label={t.topbar.notifications}
          aria-haspopup="dialog"
          aria-expanded={areNotificationsOpen}
          title={t.topbar.notifications}
          className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#C9A45C]/30 text-stone-600 transition hover:border-[#D4AF37]/60 hover:bg-[#D4AF37]/10 hover:text-[#8A641F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/60 dark:border-white/10 dark:text-zinc-300 dark:hover:border-[#D4AF37]/40 dark:hover:text-[#F3D789]"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[#D4AF37] px-1 text-center text-[9px] font-bold leading-4 text-[#211805]"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      )}
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleMenu}
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-controls="profile-avatar-menu"
        aria-label={t.topbar.account}
        title={user?.name || t.profile.guestUser}
        className={cn(
          "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-stone-200 bg-gradient-to-br from-amber-100 to-amber-300 text-[12px] font-bold text-amber-900 shadow-sm transition-shadow hover:ring-2 hover:ring-amber-300/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-white/10 dark:from-amber-700 dark:to-amber-900 dark:text-amber-50",
          className,
        )}
      >
        {user?.avatar ? (
          <img src={user.avatar} alt="" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden="true">{initials}</span>
        )}
      </button>

      {isMenuMounted && (
        <div
          id="profile-avatar-menu"
          role="menu"
          aria-label={t.topbar.account}
          aria-hidden={!isMenuOpen}
          inert={!isMenuOpen}
          onAnimationEnd={() => {
            if (!isMenuOpen) setIsMenuMounted(false);
          }}
          className={cn(
            "absolute right-0 top-[calc(100%+0.65rem)] z-[90] w-[min(17rem,calc(100vw-2rem))] origin-top-right rounded-2xl border border-white/10 bg-[#16171A]/95 p-2 text-zinc-100 shadow-2xl shadow-black/40 backdrop-blur-xl",
            isMenuOpen ? "animate-scale-in" : "pointer-events-none animate-scale-out",
          )}
        >
          <button
            type="button"
            role="menuitem"
              onClick={openNotifications}
            className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#D4AF37]/10 hover:text-[#F3D789] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50"
          >
            <Bell className="h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-[#D4AF37]" aria-hidden="true" />
            <span className="min-w-0 flex-1">{t.topbar.notifications}</span>
            {unreadCount > 0 && (
              <span className="min-w-5 rounded-full bg-[#D4AF37]/15 px-1.5 text-center text-[10px] font-semibold leading-5 text-[#F3D789]">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          <button
            ref={languageTriggerRef}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={isLanguageOpen}
            aria-controls="profile-language-menu"
            onMouseEnter={() => setIsLanguageOpen(true)}
            onFocus={() => setIsLanguageOpen(true)}
            onClick={() => setIsLanguageOpen(true)}
            className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#D4AF37]/10 hover:text-[#F3D789] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50"
          >
            <Globe2 className="h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-[#D4AF37]" aria-hidden="true" />
            <span className="min-w-0 flex-1">{t.topbar.language}</span>
            <ChevronLeft className="h-4 w-4 text-zinc-500 transition-colors group-hover:text-[#D4AF37]" aria-hidden="true" />
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={theme === "dark"}
            onClick={() => dispatch(toggleTheme())}
            className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#D4AF37]/10 hover:text-[#F3D789] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50"
          >
            {theme === "dark" ? (
              <Moon className="h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-[#D4AF37]" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-[#D4AF37]" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1">{t.settings.themeLabel}</span>
            <span
              aria-hidden="true"
              className={cn(
                "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                theme === "dark" ? "bg-[#D4AF37]" : "bg-zinc-600",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
                  theme === "dark" ? "translate-x-[18px]" : "translate-x-0.5",
                )}
              />
            </span>
          </button>

          <div role="separator" className="my-1.5 border-t border-white/10" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (!openAccountFeature()) return;
              setIsMenuOpen(false);
              setIsLanguageOpen(false);
              navigate({ name: "settings", tab: "account" });
            }}
            className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#D4AF37]/10 hover:text-[#F3D789] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50"
          >
            <Settings className="h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-[#D4AF37]" aria-hidden="true" />
            <span>{t.nav.settings}</span>
          </button>
        </div>
      )}

      {isLanguageOpen &&
        createPortal(
          <div
            ref={languageFlyoutRef}
            id="profile-language-menu"
            role="menu"
            aria-label={t.topbar.language}
            style={{
              position: "fixed",
              left: languagePosition?.left ?? 0,
              top: languagePosition?.top ?? 0,
            }}
            className="z-[110] max-h-[min(80dvh,36rem)] w-[min(19rem,calc(100vw-1.5rem))] origin-right overflow-y-auto rounded-2xl border border-white/10 bg-[#16171A]/95 p-3 text-zinc-100 shadow-2xl shadow-black/40 backdrop-blur-xl animate-scale-in"
          >
            <section role="radiogroup" aria-label={displayLanguageLabel}>
              <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                {displayLanguageLabel}
              </h3>
              <div className="space-y-1">
                {SUPPORTED_LANGUAGES.map((language) => {
                  const selected = interfaceLanguage === language.code;
                  return (
                    <button
                      key={language.code}
                      type="button"
                      role="radio"
                      aria-label={`${displayLanguageLabel}: ${language.enName}`}
                      aria-checked={selected}
                      onClick={() => dispatch(setResponseLanguage(language.code))}
                      className={cn(
                        optionClass,
                        selected
                          ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F3D789]"
                          : "border-transparent text-zinc-300 hover:border-white/10 hover:bg-white/5",
                      )}
                    >
                      <span aria-hidden="true" className="text-base leading-none">{language.flag}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{language.name}</span>
                        {language.enName !== language.name && (
                          <span className="block text-[11px] text-zinc-500">{language.enName}</span>
                        )}
                      </span>
                      {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </section>

            <div role="separator" className="my-3 border-t border-white/10" />

            <section role="radiogroup" aria-label={p.replyLanguage}>
              <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                {p.replyLanguage}
              </h3>
              <div className="space-y-1">
                <button
                  type="button"
                  role="radio"
                  aria-label={`${p.replyLanguage}: ${p.replyAuto}`}
                  aria-checked={replyLanguage === "auto"}
                  onClick={() => dispatch(setReplyLanguage("auto"))}
                  className={cn(
                    optionClass,
                    replyLanguage === "auto"
                      ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F3D789]"
                      : "border-transparent text-zinc-300 hover:border-white/10 hover:bg-white/5",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{p.replyAuto}</span>
                    <span className="block text-[11px] text-zinc-500">{p.replyAutoDesc}</span>
                  </span>
                  {replyLanguage === "auto" && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </button>
                {SUPPORTED_LANGUAGES.map((language) => {
                  const selected = replyLanguage === language.code;
                  return (
                    <button
                      key={language.code}
                      type="button"
                      role="radio"
                      aria-label={`${p.replyLanguage}: ${language.enName}`}
                      aria-checked={selected}
                      onClick={() => dispatch(setReplyLanguage(language.code))}
                      className={cn(
                        optionClass,
                        selected
                          ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F3D789]"
                          : "border-transparent text-zinc-300 hover:border-white/10 hover:bg-white/5",
                      )}
                    >
                      <span aria-hidden="true" className="text-base leading-none">{language.flag}</span>
                      <span className="min-w-0 flex-1 text-sm font-medium">{language.name}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>,
          document.body,
        )}

      <NotificationCenter
        userId={userId}
        isOpen={areNotificationsOpen}
        anchor={notificationTriggerRef.current ?? triggerRef.current}
        onClose={closeNotifications}
      />
    </div>
  );
}
