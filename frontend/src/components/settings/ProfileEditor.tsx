import { useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Check,
  CheckCircle2,
  LogOut,
  LogIn,
  BadgeCheck,
  Camera,
  Upload,
  Edit3,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { setAuthModalOpen, logout } from "../../features/auth/authSlice";
import { KhmerProfileAvatar } from "../KhmerProfileAvatar";
import type { RootState } from "../../store";
import { cn } from "../../lib/utils";
import { PRESET_AVATARS } from "./constants";
import { fmt } from "../../lib/route";
import { useTranslation } from "../../i18n/useTranslation";
import { CARD_SURFACE } from "./SettingsSection";

interface ProfileEditorProps {
  onClose: () => void;
  nameInput: string;
  setNameInput: (name: string) => void;
  avatarPreview: string;
  setAvatarPreview: (avatar: string) => void;
  isUpdatingProfile: boolean;
  onSaveProfile: () => void;
}

export function ProfileEditor({
  onClose,
  nameInput,
  setNameInput,
  avatarPreview,
  setAvatarPreview,
  isUpdatingProfile,
  onSaveProfile,
}: ProfileEditorProps) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { user, isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dirty =
    nameInput.trim() !== (user?.name || "").trim() ||
    (avatarPreview || "") !== (user?.avatar || "");

  // Image Upload Handler with Canvas Compression
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error(t.profile.notAnImage);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t.profile.tooLarge);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 256;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.85);
          setAvatarPreview(compressedDataUrl);
          toast.success(t.profile.imageLoaded);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className={cn(CARD_SURFACE, "space-y-6")}>
      {/* Profile summary row */}
      <div className="flex flex-col gap-4 border-b border-black/5 pb-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            role="button"
            tabIndex={0}
            aria-label={t.a11y.changeAvatar}
            className="group relative cursor-pointer rounded-full bg-gradient-to-br from-[#F5D48A] via-[#E8B65C] to-[#D99A2B] p-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <div className="rounded-full bg-white p-0.5 dark:bg-surface">
              <KhmerProfileAvatar
                name={nameInput || user?.name}
                avatar={avatarPreview}
                size="xl"
                role={user?.role as "admin" | "user"}
                showCrown={user?.role === "admin"}
                glow={false}
              />
            </div>
            <div className="absolute inset-[3px] z-20 flex flex-col items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span className="text-[9px] font-bold">{t.profile.change}</span>
            </div>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-base font-bold text-stone-900 dark:text-stone-100">
                {user?.name || t.profile.guestUser}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-[#FBF6EC] px-2.5 py-0.5 text-[10px] font-bold text-[#b45309] dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                {isGuest
                  ? t.profile.guestAccess
                  : user?.role === "admin"
                    ? t.profile.administrator
                    : t.profile.verifiedMember}
              </span>
            </div>
            <p className="truncate text-xs text-stone-500 dark:text-zinc-400">
              {user?.email || "guest@sastra.ai"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:justify-end">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                dispatch(logout());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-transparent px-3 py-1.5 text-xs font-semibold text-stone-500 transition-colors hover:bg-black/[0.04] hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.topbar.signOut}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                dispatch(setAuthModalOpen(true));
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-transparent px-3 py-1.5 text-xs font-semibold text-[#b45309] transition-colors hover:bg-[#FBF6EC] dark:text-amber-300 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.topbar.signIn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Edit form */}
      <div className="space-y-5">
        <div>
          <label
            htmlFor="profile-display-name"
            className="mb-1.5 block text-xs font-bold text-stone-700 dark:text-stone-300"
          >
            {t.profile.displayName}
          </label>
          <div className="relative">
            <input
              id="profile-display-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t.profile.namePlaceholder}
              className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 pr-10 text-[13px] text-stone-900 transition-all placeholder:text-stone-400 focus:border-amber-400/80 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <Edit3
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-zinc-500"
              aria-hidden="true"
            />
          </div>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImageFileChange}
          accept="image/*"
          className="hidden"
        />

        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
            {t.profile.profilePicture}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full border border-amber-200/80 bg-[#FBF6EC] px-3.5 py-2 text-xs font-semibold text-[#b45309] transition-colors hover:border-amber-300 hover:bg-[#F7EEDF] dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.profile.uploadPhoto}</span>
            </button>
            <span className="text-[11px] text-stone-500 dark:text-zinc-400">
              {t.profile.uploadHint}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
            {t.profile.presetLabel}
          </label>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {PRESET_AVATARS.map((preset) => {
              const isSelected = avatarPreview === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setAvatarPreview(preset.url);
                    toast.success(fmt(t.profile.selectedPreset, { name: preset.name }));
                  }}
                  className={cn(
                    "relative flex flex-col items-center rounded-2xl border p-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40",
                    isSelected
                      ? "border-amber-300/80 bg-[#FBF6EC] dark:border-amber-500/40 dark:bg-amber-500/10"
                      : "border-black/10 bg-white/55 hover:border-amber-300/80 hover:bg-white/85 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]",
                  )}
                >
                  <img
                    src={preset.url}
                    alt=""
                    className="h-11 w-11 rounded-full border border-amber-200/70 bg-raised object-cover"
                  />
                  <span className="mt-1.5 w-full truncate text-center text-[10.5px] font-semibold text-stone-700 dark:text-stone-300">
                    {preset.name}
                  </span>
                  {isSelected && (
                    <span
                      className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-amber-200/80 bg-white text-[#d97706] shadow-sm dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-300"
                      aria-hidden="true"
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-black/5 pt-5 dark:border-white/10">
        <button
          type="button"
          disabled={isUpdatingProfile || !dirty}
          onClick={onSaveProfile}
          className="amber-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-bold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{isUpdatingProfile ? t.profile.saving : t.profile.saveProfile}</span>
        </button>
      </div>
    </section>
  );
}
