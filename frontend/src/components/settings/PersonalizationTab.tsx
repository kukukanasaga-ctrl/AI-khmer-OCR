import { useState } from "react";
import { toast } from "react-hot-toast";
import { Save } from "lucide-react";
import { useTranslation } from "../../i18n/useTranslation";
import {
  loadCustomInstructions,
  loadNickname,
  saveCustomInstructions,
  saveNickname,
} from "../../features/personalization/personalization";
import { SettingsSection } from "./SettingsSection";

const INPUT_CLASS =
  "w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-[13.5px] text-stone-900 placeholder:text-stone-400 transition-colors focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500";

/** What Sastra AI calls you, and the instructions it follows in every chat. */
export function PersonalizationTab() {
  const { t } = useTranslation();
  const [savedNickname, setSavedNickname] = useState(loadNickname);
  const [savedInstructions, setSavedInstructions] = useState(loadCustomInstructions);
  const [nickname, setNickname] = useState(savedNickname);
  const [instructions, setInstructions] = useState(savedInstructions);

  const dirty = nickname.trim() !== savedNickname.trim() || instructions.trim() !== savedInstructions.trim();

  const handleSave = () => {
    saveNickname(nickname);
    saveCustomInstructions(instructions);
    setSavedNickname(nickname.trim());
    setSavedInstructions(instructions.trim());
    setNickname(nickname.trim());
    setInstructions(instructions.trim());
    toast.success(t.settings.prefs.saved);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SettingsSection
        title={t.settings.prefs.nickname}
        description={t.settings.prefs.nicknameDesc}
      >
        <input
          type="text"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={40}
          aria-label={t.settings.prefs.nickname}
          className={INPUT_CLASS}
        />
      </SettingsSection>

      <SettingsSection
        title={t.settings.prefs.customInstructions}
        description={t.settings.prefs.customInstructionsDesc}
      >
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          maxLength={2000}
          rows={5}
          aria-label={t.settings.prefs.customInstructions}
          placeholder={t.settings.prefs.customInstructionsPlaceholder}
          className={`${INPUT_CLASS} resize-y leading-relaxed`}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty}
            className="inline-flex items-center gap-2 rounded-full bg-[#d97706] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#b45309] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {t.settings.prefs.save}
          </button>
          <button
            type="button"
            onClick={() => setInstructions("")}
            disabled={!instructions}
            className="rounded-full border border-black/10 bg-white px-4 py-2 text-[13px] font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.07] cursor-pointer"
          >
            {t.settings.prefs.clearInstructions}
          </button>
        </div>
      </SettingsSection>
    </div>
  );
}
