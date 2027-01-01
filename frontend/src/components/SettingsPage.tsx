import { memo, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowLeft,
  Cpu,
  CreditCard,
  Palette,
  Puzzle,
  ShieldCheck,
  SlidersHorizontal,
  User as UserIcon,
  UserCog,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { setAuthModalOpen, updateUserProfile } from "../features/auth/authSlice";
import { useUpdateProfileMutation } from "../features/auth/authApi";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";
import { navigate } from "../lib/route";
import { cn } from "../lib/utils";
import type { SettingsTab } from "./settings/types";
import { useVoicePreview } from "./settings/useVoicePreview";
import { AccountTab } from "./settings/AccountTab";
import { GeneralTab } from "./settings/GeneralTab";
import { AppearanceTab } from "./settings/AppearanceTab";
import { ProviderTab } from "./settings/ProviderTab";
import { PrivacyTab } from "./settings/PrivacyTab";
import { PersonalizationTab } from "./settings/PersonalizationTab";
import { ConnectedAppsTab } from "./settings/ConnectedAppsTab";
import SubscriptionPage from "../features/subscription/SubscriptionPage";
import PaymentReviewTab from "../features/subscription/PaymentReviewTab";
import { useGetManualPaymentCountsQuery } from "../features/subscription/adminPaymentsApi";

export type { SettingsTab } from "./settings/types";

/**
 * Settings as a full page (#/settings/<tab>): a frameless sticky rail of pill tabs on the left
 * and a single focused column on the right. Changes apply as they're made.
 */
export default memo(function SettingsPage({ tab = "general" }: { tab?: SettingsTab }) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { user, isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  // Local state answers clicks instantly; the URL follows, and Back/Forward flow in through `tab`.
  const [activeTab, setActiveTab] = useState<SettingsTab>(tab);
  useEffect(() => setActiveTab(tab), [tab]);
  const select = (next: SettingsTab) => {
    setActiveTab(next);
    navigate({ name: "settings", tab: next });
  };

  // Profile edit state
  const [updateProfileApi, { isLoading: isUpdatingProfile }] = useUpdateProfileMutation();
  const [nameInput, setNameInput] = useState(user?.name || "");
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || "");
  useEffect(() => {
    setNameInput(user?.name || "");
    setAvatarPreview(user?.avatar || "");
  }, [user]);

  const [selectedVoice, setSelectedVoice] = useState(() => localStorage.getItem("sastra_voice") || "km-KH-PisethNeural");
  const { previewingVoice, setPreviewingVoice, previewAudioRef, handlePreviewVoice } = useVoicePreview();
  // Leaving the page stops a voice preview that's still playing.
  useEffect(
    () => () => {
      previewAudioRef.current?.pause();
      previewAudioRef.current = null;
      setPreviewingVoice(null);
    },
    [previewAudioRef, setPreviewingVoice],
  );

  const handleSaveProfile = async () => {
    const name = nameInput.trim();
    if (name.length < 2 || name.length > 60) {
      toast.error("Display name must be between 2 and 60 characters.");
      return;
    }
    if (!isAuthenticated || isGuest) {
      toast.error("Sign in with an account to update your profile.");
      dispatch(setAuthModalOpen(true));
      return;
    }
    try {
      const updated = await updateProfileApi({ name, avatar: avatarPreview }).unwrap();
      dispatch(updateUserProfile({ name: updated.name, avatar: updated.avatar || "" }));
      toast.success("Profile updated successfully.");
    } catch (error) {
      const apiError = error as { status?: number; data?: { detail?: string } };
      const message = apiError.data?.detail
        || (apiError.status === 401 ? "Session expired. Please sign in again." : "Could not save your profile. Please try again.");
      toast.error(message);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: typeof Cpu; description: string }[] = [
    { id: "general", label: t.settings.prefs.tabGeneral, icon: SlidersHorizontal, description: t.settings.prefs.descGeneral },
    { id: "appearance", label: t.settings.tabs.appearance, icon: Palette, description: t.settings.prefs.descAppearance },
    { id: "provider", label: t.settings.tabs.models, icon: Cpu, description: t.settings.prefs.descModels },
    {
      id: "personalization",
      label: t.nav.personalization,
      icon: UserCog,
      description: t.settings.prefs.descPersonalization,
    },
    {
      id: "connected-apps",
      label: t.nav.connectedApps,
      icon: Puzzle,
      description: t.settings.prefs.descConnectedApps,
    },
    { id: "account", label: t.settings.prefs.tabAccount, icon: UserIcon, description: t.settings.prefs.descAccount },
    { id: "privacy", label: t.settings.prefs.tabPrivacy, icon: ShieldCheck, description: t.settings.prefs.descPrivacy },
    {
      id: "subscription",
      label: t.nav.subscription,
      icon: CreditCard,
      description: t.settings.prefs.descSubscription,
    },
    ...(user?.role === "admin"
      ? [{
          id: "payment-review" as const,
          label: "Payment review",
          icon: ClipboardCheck,
          description: "Review payment proofs and export subscription records",
        }]
      : []),
  ];
  const current = tabs.find((x) => x.id === activeTab) ?? tabs[0];
  const HeaderIcon = current.icon;
  const { data: paymentCounts } = useGetManualPaymentCountsQuery(undefined, {
    skip: activeTab !== "payment-review" || user?.role !== "admin",
  });

  return (
    // h-full, not flex-1: the wrapper App puts this in isn't a flex container, so only an
    // explicit height makes this box (rather than the clipped page behind it) the scroller.
    <div className="relative h-full min-h-0 overflow-y-auto scrollbar-thin bg-basalt" data-scroll-root>
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-5 px-4 pb-16 pt-4 sm:px-5 sm:pt-6 lg:flex-row lg:gap-10 lg:px-8">
        {/* Frameless sticky left rail; a scrollable tab strip on phones */}
        <aside className="w-full min-w-0 shrink-0 self-start lg:sticky lg:top-8 lg:w-56">
          <button
            type="button"
            onClick={() => navigate({ name: "chat" })}
            className="inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-[13px] font-medium text-stone-500 transition-colors hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t.nav.backToChat}
          </button>

          <nav
            role="tablist"
            aria-label={t.settings.title}
            aria-orientation="vertical"
            className="mt-3 flex flex-row gap-1.5 overflow-x-auto pb-1 scrollbar-thin lg:mt-5 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {tabs.map(({ id, label, icon: Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`settings-tab-${id}`}
                  aria-selected={selected}
                  aria-controls="settings-panel"
                  onClick={() => select(id)}
                  className={cn(
                    "group inline-flex w-auto shrink-0 items-center gap-3 whitespace-nowrap rounded-full px-3.5 py-2.5 text-left text-[13.5px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 lg:w-full",
                    selected
                      ? "bg-[#FBF6EC] font-bold text-stone-900 shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:bg-amber-500/10 dark:text-amber-100"
                      : "font-medium text-stone-600 hover:bg-stone-900/[0.04] hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-100",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      selected ? "text-[#d97706] dark:text-amber-400" : "text-stone-400 dark:text-zinc-500",
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main column */}
        <div
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`settings-tab-${activeTab}`}
          className="min-w-0 w-full max-w-3xl flex-1"
        >
          {/* Dynamic header */}
          <header className="flex flex-wrap items-center justify-between gap-3.5 pb-5 sm:pb-6">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#EFE4CF] bg-[#FBF6EC] text-[#d97706] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
                <HeaderIcon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="font-heading text-xl font-bold text-stone-900 break-words dark:text-zinc-50">
                  {current.label}
                </h1>
                <p className="mt-0.5 font-khmer text-[12.5px] text-stone-500 break-words dark:text-zinc-400">
                  {current.description}
                </p>
              </div>
            </div>
            {activeTab === "payment-review" && user?.role === "admin" && (
              <div className="flex shrink-0 items-center gap-2 text-[11px] sm:text-xs">
                <span className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface/70 px-3 py-1.5 text-muted-foreground">
                  Pending:
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                    {paymentCounts?.pending ?? "—"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface/70 px-3 py-1.5 text-muted-foreground">
                  Approved:
                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    {paymentCounts?.approved ?? "—"}
                  </span>
                </span>
              </div>
            )}
          </header>

          <div className="space-y-5">
            {activeTab === "general" && (
              <GeneralTab
                selectedVoice={selectedVoice}
                setSelectedVoice={setSelectedVoice}
                previewingVoice={previewingVoice}
                onPreviewVoice={handlePreviewVoice}
              />
            )}
            {activeTab === "account" && (
              <AccountTab
                // Nothing to close on a page; signing in opens its dialog over it.
                onClose={() => {}}
                nameInput={nameInput}
                setNameInput={setNameInput}
                avatarPreview={avatarPreview}
                setAvatarPreview={setAvatarPreview}
                isUpdatingProfile={isUpdatingProfile}
                onSaveProfile={handleSaveProfile}
              />
            )}
            {activeTab === "appearance" && <AppearanceTab />}
            {activeTab === "provider" && <ProviderTab />}
            {activeTab === "privacy" && <PrivacyTab />}
            {activeTab === "personalization" && <PersonalizationTab />}
            {activeTab === "connected-apps" && <ConnectedAppsTab />}
            {activeTab === "subscription" && <SubscriptionPage embedded />}
            {activeTab === "payment-review" && user?.role === "admin" && <PaymentReviewTab counts={paymentCounts} />}
          </div>
        </div>
      </div>
    </div>
  );
});
