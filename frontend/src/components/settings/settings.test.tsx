import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BACKGROUND_PRESETS, NO_BACKGROUND_ID } from "../../data/backgrounds";
import { makeStore } from "../../store";
import { setAuthCredentials, type UserProfile } from "../../features/auth/authSlice";
import { setResponseLanguage } from "../../features/chat/chatSlice";
import { saveConversation } from "../../features/conversations/conversationsSlice";
import KhmerSanctuaryBackdrop from "../KhmerSanctuaryBackdrop";
import SettingsPage from "../SettingsPage";
import ChatInput from "../ChatInput";

const guest: UserProfile = { id: "guest-1", email: "guest-1@guest.sastra.ai", name: "Guest", role: "guest", createdAt: 0 };
const member: UserProfile = {
  id: "usr-1",
  email: "kakukanaraya@gmail.com",
  name: "phoun",
  role: "member",
  createdAt: 0,
};
const noop = () => {};

function setup(user: UserProfile = guest) {
  const store = makeStore();
  store.dispatch(setResponseLanguage("en"));
  store.dispatch(setAuthCredentials({ user, token: "tok" }));
  return store;
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("reply language", () => {
  it("defaults to English, independent of the interface language", () => {
    const store = setup();
    expect(store.getState().chat.replyLanguage).toBe("en");
    render(
      <Provider store={store}>
        <SettingsPage />
      </Provider>,
    );
    // Opens on General, which says what it's for.
    expect(screen.getByText("Language and read-aloud voice")).toBeTruthy();
    const replyGroup = screen.getByRole("radiogroup", { name: "Reply language" });
    expect(within(replyGroup).getByRole("radio", { name: "English" }).getAttribute("aria-checked")).toBe("true");

    fireEvent.click(replyGroup.querySelector('[role="radio"]:nth-child(2)')!); // ភាសាខ្មែរ
    expect(store.getState().chat.replyLanguage).toBe("km");
    expect(store.getState().chat.responseLanguage).toBe("en"); // interface unchanged
    expect(localStorage.getItem("sastra_reply_language")).toBe('"km"');
  });

  it("defaults both the interface and reply language to English", () => {
    const store = makeStore();
    expect(store.getState().chat.responseLanguage).toBe("en");
    expect(store.getState().chat.replyLanguage).toBe("en");
  });

  it("shows five reply language cards and four interface language cards with warm active styling", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage />
      </Provider>,
    );

    const replyGroup = screen.getByRole("radiogroup", { name: "Reply language" });
    const replyCards = within(replyGroup).getAllByRole("radio");
    expect(replyCards).toHaveLength(5);
    expect(within(replyGroup).getByText("Auto")).toBeTruthy();
    expect(within(replyGroup).getByText("Same as your message")).toBeTruthy();
    expect(within(replyGroup).getByText("ភាសាខ្មែរ")).toBeTruthy();
    expect(within(replyGroup).getByText("ភាសាខ្មែរ").closest("button")?.className).not.toContain("bg-[#FBF6EC]");
    expect(within(replyGroup).getByRole("radio", { name: "English" }).className).toContain("bg-[#FBF6EC]");
    expect(within(replyGroup).getByRole("radio", { name: "English" }).className).toContain("border-amber-300/80");

    const interfaceGroup = screen.getByRole("radiogroup", { name: "Interface language" });
    expect(within(interfaceGroup).getAllByRole("radio")).toHaveLength(4);
    expect(within(interfaceGroup).getByText("Français")).toBeTruthy();
    expect(within(interfaceGroup).getByText("中文")).toBeTruthy();
  });

  it("lists the six read-aloud voice personas with play controls", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage />
      </Provider>,
    );

    for (const role of [
      "Senior Professor",
      "Tech & STEM Educator",
      "Literature Educator",
      "Standard Male Voice",
      "Standard Female Voice",
      "Elder Historian",
    ]) {
      expect(screen.getByText(role)).toBeTruthy();
    }
    expect(screen.getAllByRole("button", { name: "Play" })).toHaveLength(6);
  });
});

describe("SettingsPage", () => {
  it("describes each tab in the header and gives it its own address", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage />
      </Provider>,
    );
    fireEvent.click(screen.getByRole("tab", { name: /Privacy/ }));
    expect(screen.getByText("Manage what is stored and control your data")).toBeTruthy();
    // Settings is a page: each tab has its own address, so Back and links work.
    expect(window.location.hash).toBe("#/settings/privacy");
    expect(screen.getByRole("tab", { name: /Privacy/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText(/only you and the Sastra AI administrators can see them/)).toBeTruthy();
  });

  it("shows all eight tabs in a frameless sticky rail, including Subscription", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage />
      </Provider>,
    );

    const tablist = screen.getByRole("tablist", { name: "Settings" });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs).toHaveLength(8);
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "General",
      "Appearance",
      "AI Models",
      "Personalization",
      "Connected apps",
      "Account",
      "Privacy",
      "Subscription",
    ]);
    expect(tablist.parentElement?.className).toContain("w-56");
    expect(tablist.parentElement?.className).toContain("sticky");
    expect(tablist.parentElement?.className).toContain("top-8");
    expect(tabs[0].className).toContain("rounded-full");
    expect(tabs[0].className).toContain("bg-[#FBF6EC]");
    expect(tabs[0].className).toContain("font-bold");
    expect(screen.getByRole("tabpanel").className).toContain("max-w-3xl");
  });

  it("asks guests to create an account instead of showing a profile they can't save", () => {
    const store = setup();
    render(
      <Provider store={store}>
        <SettingsPage tab="account" />
      </Provider>,
    );
    expect(screen.queryByRole("button", { name: /Save changes/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    expect(store.getState().auth.authModalOpen).toBe(true);
    expect(store.getState().auth.authMode).toBe("signup");
  });

  it("shows the unified profile card and enables Save changes only when edited", () => {
    render(
      <Provider store={setup(member)}>
        <SettingsPage tab="account" />
      </Provider>,
    );

    expect(screen.getByText("phoun")).toBeTruthy();
    expect(screen.getByText("Verified Member")).toBeTruthy();
    expect(screen.getByText("kakukanaraya@gmail.com")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Sign Out/i })).toBeTruthy();
    expect(screen.getByText("Upload Custom Photo (JPG / PNG)")).toBeTruthy();
    expect(screen.getByText("Max 5MB • Automatically scaled")).toBeTruthy();
    for (const name of ["Angkor", "Bayon", "Palm", "Lotus", "Phnom", "Digital"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }

    const save = screen.getByRole("button", { name: /Save changes/i }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Display Name"), { target: { value: "phoun edited" } });
    expect(save.disabled).toBe(false);
    expect(save.className).toContain("amber-cta");
  });

  it("replaces the app launcher with a Back to Chat button on the settings header", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage />
      </Provider>,
    );

    expect(screen.queryByRole("button", { name: "Apps" })).toBeNull();
    expect(screen.queryByRole("menu", { name: "Apps" })).toBeNull();
    const back = screen.getByRole("button", { name: "Back to Chat" });
    expect(back.getAttribute("title")).toBeNull();

    fireEvent.click(back);
    expect(window.location.hash).toBe("#/");
  });

  it("confirms before deleting all conversations and exports chats as JSON", () => {
    const store = setup();
    for (let i = 0; i < 13; i += 1) {
      store.dispatch(
        saveConversation({
          messages: [{ role: "user", content: `hi ${i}`, timestamp: "" }],
          sessionId: `s${i}`,
        }),
      );
    }
    render(
      <Provider store={store}>
        <SettingsPage tab="privacy" />
      </Provider>,
    );

    expect(screen.getByRole("button", { name: /Delete all conversations \(13\)/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Export chats \(JSON\)/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Delete all conversations/ }));
    expect(store.getState().conversations.list).toHaveLength(13);
    expect(screen.getByText("Are you sure you want to delete all 13 conversations?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    expect(store.getState().conversations.list).toHaveLength(0);
  });

  it("downloads a JSON backup of browser conversations", () => {
    const store = setup();
    store.dispatch(
      saveConversation({
        messages: [{ role: "user", content: "hello", timestamp: "" }],
        sessionId: "s1",
      }),
    );
    const createObjectURL = vi.fn(() => "blob:chats");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeObjectURL });
    let downloadedAs = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloadedAs = this.download;
    });

    render(
      <Provider store={store}>
        <SettingsPage tab="privacy" />
      </Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Export chats \(JSON\)/ }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(downloadedAs).toBe("sastra-conversations.json");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:chats");
  });
});

describe("AI Models settings", () => {
  it("shows the active Gemini model, capabilities, and response style options", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage tab="provider" />
      </Provider>,
    );

    expect(screen.getByText("Google Gemini 4 Hydrogen")).toBeTruthy();
    expect(screen.getByText("Recommended")).toBeTruthy();
    expect(screen.getByText("Cloud Hosted")).toBeTruthy();
    expect(
      screen.getByText(
        "High-speed sovereign multimodal AI with deep Khmer NLP reasoning, image understanding, and live web research.",
      ),
    ).toBeTruthy();

    for (const value of ["1M Tokens", "Native Fluency", "Vision & Audio", "Live Search"]) {
      expect(screen.getByText(value)).toBeTruthy();
    }

    const concise = screen.getByRole("radio", { name: "Concise" });
    const balanced = screen.getByRole("radio", { name: "Balanced" });
    const detailed = screen.getByRole("radio", { name: "Detailed" });
    expect(balanced.getAttribute("aria-checked")).toBe("true");
    expect(balanced.className).toContain("bg-[#FBF6EC]");
    expect(concise.getAttribute("aria-checked")).toBe("false");
    expect(detailed.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(concise);
    expect(concise.getAttribute("aria-checked")).toBe("true");
    expect(localStorage.getItem("sastra_response_style")).toBe("concise");
  });
});

describe("Personalization and Connected apps settings", () => {
  it("saves the nickname and custom instructions for later chats", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage tab="personalization" />
      </Provider>,
    );

    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Nickname"), { target: { value: "Dara" } });
    fireEvent.change(screen.getByLabelText("Custom instructions"), {
      target: { value: "Answer briefly." },
    });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    expect(localStorage.getItem("sastra_nickname")).toBe("Dara");
    expect(localStorage.getItem("sastra_custom_instructions")).toBe("Answer briefly.");
  });

  it("lists the connected-apps page under its own address", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage tab="connected-apps" />
      </Provider>,
    );

    expect(screen.getByRole("heading", { name: "Connected apps" })).toBeTruthy();
    expect(screen.getByText("Google Drive")).toBeTruthy();
    expect(screen.getByText("GitHub")).toBeTruthy();
    expect(screen.getAllByText("Coming soon").length).toBeGreaterThanOrEqual(1);
  });
});

describe("Subscription settings", () => {
  it("shows the Free, Pro, and Team plans with the payments notice", () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    render(
      <Provider store={setup()}>
        <SettingsPage tab="subscription" />
      </Provider>,
    );

    expect(screen.getByRole("heading", { name: "Subscription" })).toBeTruthy();
    expect(screen.getByText("Manage your plan and unlock the Documents workspace")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Unlock your Document Workspace with Sastra AI" })).toBeTruthy();
    expect(screen.getByText("Free")).toBeTruthy();
    expect(screen.getByText("Pro")).toBeTruthy();
    expect(screen.getByText("Team")).toBeTruthy();
    expect(screen.getByText("$0")).toBeTruthy();
    expect(screen.getByText("$9")).toBeTruthy();
    expect(screen.getByText("$29")).toBeTruthy();
    expect(screen.getAllByText("Current Plan").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Most Popular")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Current Plan/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Upgrade to Pro/ }).className).toContain("amber-cta");
    expect(screen.getByRole("button", { name: /Contact Sales/ })).toBeTruthy();
    expect(
      screen.getByText("Payments are not enabled yet. Subscriptions cannot be purchased at this time."),
    ).toBeTruthy();
  });
});

describe("ChatInput", () => {
  it("is tall enough for one line of 16px text, so no scrollbar shows", () => {
    render(
      <Provider store={setup()}>
        <ChatInput onSend={noop} onStop={noop} disabled={false} isStreaming={false} />
      </Provider>,
    );
    const box = screen.getByRole("textbox");
    expect(box.style.minHeight).toBe("32px");
    expect(box.style.overflowY).toBe("hidden");
  });

  it("does not show the conversation mode picker", () => {
    render(
      <Provider store={setup()}>
        <ChatInput onSend={noop} onStop={noop} disabled={false} isStreaming={false} />
      </Provider>,
    );

    expect(screen.queryByRole("button", { name: /Conversation mode/ })).toBeNull();
    expect(screen.queryByRole("menu", { name: "Conversation mode" })).toBeNull();
  });
});

describe("Appearance background and wallpaper", () => {
  it("switches between White and Black backgrounds in Settings", () => {
    const store = setup();
    render(
      <Provider store={store}>
        <SettingsPage tab="appearance" />
      </Provider>,
    );

    const group = screen.getByRole("radiogroup", { name: "Background" });
    const settingsPanel = screen.getByRole("tabpanel");
    const whiteBtn = within(group).getByRole("radio", { name: /White/i });
    const blackBtn = within(group).getByRole("radio", { name: /Black/i });

    expect(settingsPanel.className).toContain("max-w-3xl");
    expect(settingsPanel.querySelector(".glass-panel")).toBeNull();
    expect(store.getState().theme.current).toBe("dark");
    expect(blackBtn.getAttribute("aria-checked")).toBe("true");
    expect(blackBtn.className).toContain("bg-[#FBF6EC]");
    expect(blackBtn.className).toContain("border-amber-300/80");

    fireEvent.click(whiteBtn);
    expect(store.getState().theme.current).toBe("light");
    expect(whiteBtn.getAttribute("aria-checked")).toBe("true");
    expect(blackBtn.getAttribute("aria-checked")).toBe("false");
  });

  it("supports choosing No Wallpaper, disabling brightness and removing the backdrop image", () => {
    const store = setup();
    const { container } = render(
      <Provider store={store}>
        <KhmerSanctuaryBackdrop />
        <SettingsPage tab="appearance" />
      </Provider>,
    );

    expect(container.querySelector('[style*="background-image"]')).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /No Wallpaper/i }));
    expect(store.getState().theme.backgroundId).toBe(NO_BACKGROUND_ID);
    expect(container.querySelector('[style*="background-image"]')).toBeNull();

    const brightnessGroup = screen.getByRole("radiogroup", { name: "Wallpaper brightness" });
    const brightnessOptions = within(brightnessGroup).getAllByRole("radio");
    expect(brightnessOptions.every((el) => (el as HTMLButtonElement).disabled)).toBe(true);

    expect(screen.queryByText("Apply", { exact: true })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(BACKGROUND_PRESETS[0].nameEn) }));
    expect(store.getState().theme.backgroundId).toBe(BACKGROUND_PRESETS[0].id);
  });

  it("expands and collapses the extra wallpapers and lists eight Khmer fonts", () => {
    render(
      <Provider store={setup()}>
        <SettingsPage tab="appearance" />
      </Provider>,
    );

    expect(screen.queryByRole("button", { name: /Phnom Bakheng Sunset/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Preah Vihear Mountain/ }).textContent).not.toContain("Cliff");
    fireEvent.click(screen.getByRole("button", { name: /Show all wallpapers/ }));
    expect(screen.getByRole("button", { name: /Phnom Bakheng Sunset/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Angkor Thom Victory Gate/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Celestial Lotus Pavilion/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Show fewer wallpapers/ }));
    expect(screen.queryByRole("button", { name: /Phnom Bakheng Sunset/ })).toBeNull();

    for (const font of [
      "Kantumruy Pro",
      "Battambang",
      "Siemreap",
      "Moul Royal",
      "Hanuman Serif",
      "Noto Serif Khmer",
      "Suwannaphum",
      "Kdam Thmor Pro",
    ]) {
      expect(screen.getByText(font)).toBeTruthy();
    }
    expect(screen.queryByText("Noto Sans Khmer")).toBeNull();
  });
});
