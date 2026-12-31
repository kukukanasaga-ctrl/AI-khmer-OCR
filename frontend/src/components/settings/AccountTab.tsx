import { useDispatch, useSelector } from "react-redux";
import { UserPlus } from "lucide-react";
import { setAuthMode, setAuthModalOpen } from "../../features/auth/authSlice";
import type { RootState } from "../../store";
import { useTranslation } from "../../i18n/useTranslation";
import { ProfileEditor } from "./ProfileEditor";
import { CARD_SURFACE } from "./SettingsSection";

interface AccountTabProps {
  onClose: () => void;
  nameInput: string;
  setNameInput: (name: string) => void;
  avatarPreview: string;
  setAvatarPreview: (avatar: string) => void;
  isUpdatingProfile: boolean;
  onSaveProfile: () => void;
}

/** Profile for signed-in members; guests (who can't save a profile) get an invitation to sign up. */
export function AccountTab(props: AccountTabProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const isGuest = useSelector((s: RootState) => s.auth.isGuest);

  if (isGuest) {
    const openAuth = (mode: "signup" | "signin") => {
      dispatch(setAuthMode(mode));
      dispatch(setAuthModalOpen(true));
      props.onClose();
    };
    return (
      <div className="animate-fade-in">
        <section className={CARD_SURFACE}>
          <h3 className="font-heading text-[15px] font-semibold text-stone-900 dark:text-zinc-50">
            {t.settings.prefs.guestTitle}
          </h3>
          <p className="mt-1.5 font-khmer text-[13px] leading-relaxed text-stone-600 dark:text-zinc-400">
            {t.settings.prefs.guestBody}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => openAuth("signup")}
              className="inline-flex items-center gap-2 rounded-full bg-[#d97706] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#b45309] cursor-pointer"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {t.topbar.createAccount}
            </button>
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="rounded-full border border-black/10 px-4 py-2 text-[13px] font-semibold text-stone-700 transition-colors hover:border-amber-300/80 hover:bg-[#FBF6EC] dark:border-white/15 dark:text-stone-200 dark:hover:bg-white/[0.05] cursor-pointer"
            >
              {t.topbar.signIn}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <ProfileEditor {...props} />
    </div>
  );
}
