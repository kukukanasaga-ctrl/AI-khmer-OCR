import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../store";
import { navigate } from "../lib/route";
import { setAuthModalOpen } from "../features/auth/authSlice";
import { useTranslation } from "../i18n/useTranslation";
import { cn } from "../lib/utils";

/** The circular profile avatar used in the home navigation and the active-chat top bar. */
export default function ProfileAvatarButton({ className }: { className?: string }) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { user, isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);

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

  return (
    <button
      type="button"
      onClick={openProfile}
      aria-label={t.topbar.account}
      title={user?.name || t.profile.guestUser}
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-stone-200 bg-gradient-to-br from-amber-100 to-amber-300 text-[12px] font-bold text-amber-900 shadow-sm transition-shadow hover:ring-2 hover:ring-amber-300/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-white/10 dark:from-amber-700 dark:to-amber-900 dark:text-amber-50 cursor-pointer",
        className,
      )}
    >
      {user?.avatar ? (
        <img src={user.avatar} alt="" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </button>
  );
}
