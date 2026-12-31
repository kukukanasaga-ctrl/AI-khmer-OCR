import { useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  CheckCircle2,
  LogOut,
  LogIn,
  BadgeCheck,
  Camera,
  Upload,
  Check,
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
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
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
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 border-b border-black/5 pb-4 dark:border-white/[0.07] sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {/* Main Avatar with Khmer Art Halo & Edit Badge */}
          <div
            role="button"
            tabIndex={0}
            aria-label={t.a11y.changeAvatar}
            className="relative group cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <KhmerProfileAvatar
              name={nameInput || user?.name}
              avatar={avatarPreview}
              size="xl"
              role={user?.role as "admin" | "user"}
              showCrown={user?.role === "admin"}
              glow={true}
            />
            {/* Hover Overlay */}
            <div className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 flex flex-col items-center justify-center text-gold transition-opacity duration-200 z-20">
              <Camera className="h-5 w-5" />
              <span className="text-[9px] font-bold">{t.profile.change}</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-stone-900 dark:text-stone-100 font-sans">
                {user?.name || t.profile.guestUser}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-gold border border-gold/30">
                <BadgeCheck className="h-3 w-3" />
                {isGuest ? t.profile.guestAccess : user?.role === "admin" ? t.profile.administrator : t.profile.verifiedMember}
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
              {user?.email || "guest@sastra.ai"}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                dispatch(logout());
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.topbar.signOut}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                dispatch(setAuthModalOpen(true));
              }}
              className="flex items-center gap-1.5 rounded-xl border border-gold/50 bg-gold/20 px-3.5 py-1.5 text-xs font-semibold text-gold hover:bg-gold/30 transition-all cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{t.topbar.signIn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Edit Form */}
      <div className="space-y-4 pt-1">
        {/* Name Input */}
        <div>
          <label htmlFor="profile-display-name" className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            {t.profile.displayName}
          </label>
          <div className="relative">
            <input
              id="profile-display-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t.profile.namePlaceholder}
              className="w-full rounded-xl border border-black/10 bg-white/60 px-3.5 py-2.5 pr-9 font-sans text-[13px] text-stone-900 transition-all placeholder:text-stone-400 focus:border-amber-500/60 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <Edit3 className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-stone-500" />
          </div>
        </div>

        {/* Upload Custom Photo Button (Hidden File Input) */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImageFileChange}
          accept="image/*"
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-gold/50 bg-gold/15 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-gold hover:bg-gold/25 transition-all cursor-pointer shadow-sm"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t.profile.uploadPhoto}</span>
          </button>
          <span className="text-[11px] text-stone-500 font-sans">
            {t.profile.uploadHint}
          </span>
        </div>

        {/* Preset Avatars Selection */}
        <div className="pt-2">
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-2">
            {t.profile.presetLabel}
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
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
                    "relative flex flex-col items-center rounded-2xl border p-2 cursor-pointer transition-all",
                    isSelected
                      ? "border-amber-500/40 bg-amber-500/10"
                      : "border-black/10 bg-white/55 hover:border-amber-500/45 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]",
                  )}
                >
                  <img
                    src={preset.url}
                    alt={preset.name}
                    className="h-11 w-11 rounded-full object-cover bg-raised border border-gold/40"
                  />
                  <span className="text-[10px] font-semibold text-stone-700 dark:text-stone-300 mt-1.5 text-center truncate w-full">
                    {preset.name.split(" ")[0]}
                  </span>
                  {isSelected && (
                    <div className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Save Profile Button */}
        <div className="pt-3 border-t border-line flex justify-end">
          <button
            type="button"
            disabled={isUpdatingProfile}
            onClick={onSaveProfile}
            className="amber-cta inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[13px] font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isUpdatingProfile ? t.profile.saving : t.profile.saveProfile}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
