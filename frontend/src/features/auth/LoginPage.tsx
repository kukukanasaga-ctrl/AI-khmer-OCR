
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useDispatch } from "react-redux";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Moon,
} from "lucide-react";
import { setAuthCredentials } from "./authSlice";
import { authErrorMessage } from "./authErrors";
import { navigate } from "../../lib/route";
import { toggleTheme } from "../theme/themeSlice";
import {
  useLoginMutation,
  useRegisterMutation,
  useGoogleLoginMutation,
} from "./authApi";
import { toast } from "react-hot-toast";

const GOOGLE_CLIENT_ID = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_CLIENT_ID ?? ""
).trim();

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityServices {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        ux_mode?: "popup" | "redirect";
        locale?: string;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme?: string;
          size?: string;
          text?: string;
          shape?: string;
          logo_alignment?: string;
          width?: number;
        },
      ) => void;
    };
  };
}

const I18N = {
  en: {
    brand: "SASTRA AI",
    tagline: "សាស្ត្រា",
    heroSubtitle: "Cambodian Artificial Intelligence Assistant",
    heroBody: "Conversations, documents, learning and Cambodia-focused information — in Khmer and English, grounded in sources you can trust.",
    wisdomQuote: "«ចំណេះដឹងគឺជាអំណាច»",
    wisdomSub: "KNOWLEDGE IS POWER",
    welcomeBack: "Welcome back",
    signInSubtitle: "Sign in to continue",
    createAccount: "Create your account",
    signUpSubtitle: "Sign up to get started",
    signInBtn: "Sign in",
    noAccount: "Don't have an account?",
    signUp: "Sign up",
    errSignIn: "Invalid email or password",
    errSignUp: "Registration failed. Please try again.",
    fullName: "Full Name",
    fullNamePlaceholder: "Enter your full name",
    email: "Email",
    emailPlaceholder: "you@example.com",
    password: "Password",
    passwordPlaceholder: "Enter your password",
    confirmPassword: "Confirm password",
    confirmPasswordPlaceholder: "Confirm your password",
    createAccountBtn: "Create account",
    or: "OR",
    googleSignIn: "Continue with Google",
    alreadyHaveAccount: "Already have an account?",
    logIn: "Log in",
    copyright: "© 2026 Sastra AI. All rights reserved.",
    errName: "Please enter your full name",
    errPassLen: "Password must be at least 6 characters",
    errPassMatch: "Passwords do not match",
    errEmailPass: "Please enter your email and password",
  },
  km: {
    brand: "SASTRA AI",
    tagline: "សាស្ត្រា",
    heroSubtitle: "ជំនួយការបញ្ញាសិប្បនិម្មិតកម្ពុជា",
    heroBody: "Conversations, documents, learning and Cambodia-focused information — in Khmer and English, grounded in sources you can trust.",
    wisdomQuote: "«ចំណេះដឹងគឺជាអំណាច»",
    wisdomSub: "KNOWLEDGE IS POWER",
    welcomeBack: "សូមស្វាគមន៍ត្រឡប់មកវិញ",
    signInSubtitle: "ចូលគណនីដើម្បីបន្ត",
    createAccount: "បង្កើតគណនីរបស់អ្នក",
    signUpSubtitle: "ចុះឈ្មោះដើម្បីចាប់ផ្តើម",
    signInBtn: "ចូលគណនី",
    noAccount: "មិនទាន់មានគណនី?",
    signUp: "ចុះឈ្មោះ",
    errSignIn: "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ",
    errSignUp: "ការចុះឈ្មោះបរាជ័យ។ សូមព្យាយាមម្តងទៀត។",
    fullName: "ឈ្មោះពេញ",
    fullNamePlaceholder: "បញ្ចូលឈ្មោះពេញរបស់អ្នក",
    email: "អ៊ីមែល",
    emailPlaceholder: "you@example.com",
    password: "ពាក្យសម្ងាត់",
    passwordPlaceholder: "បញ្ចូលពាក្យសម្ងាត់",
    confirmPassword: "ផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់",
    confirmPasswordPlaceholder: "បញ្ចូលពាក្យសម្ងាត់ម្តងទៀត",
    createAccountBtn: "បង្កើតគណនី",
    or: "ឬ",
    googleSignIn: "បន្តជាមួយ Google",
    alreadyHaveAccount: "មានគណនីរួចហើយ?",
    logIn: "ចូលគណនី",
    copyright: "© 2026 Sastra AI. រក្សាសិទ្ធិគ្រប់យ៉ាង។",
    errName: "សូមបញ្ចូលឈ្មោះពេញរបស់អ្នក",
    errPassLen: "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងហោចណាស់ ៦ តួអក្សរ",
    errPassMatch: "ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ",
    errEmailPass: "សូមបញ្ចូលអ៊ីមែល និងពាក្យសម្ងាត់របស់អ្នក",
  },
};

export default function LoginPage({ mode }: { mode: "signin" | "signup" }) {
  const dispatch = useDispatch();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [language, setLanguage] = useState<"en" | "km">(() => {
    return (localStorage.getItem("sastra_lang") as "en" | "km") || "km";
  });

  const switchLanguage = (lang: "en" | "km") => {
    setLanguage(lang);
    localStorage.setItem("sastra_lang", lang);
  };

  const t = I18N[language];


  const [loginApi, { isLoading: isLoggingIn }] = useLoginMutation();
  const [registerApi, { isLoading: isRegistering }] = useRegisterMutation();
  const [googleApi, { isLoading: isGoogleLoggingIn }] = useGoogleLoginMutation();

  const isLoading = isLoggingIn || isRegistering || isGoogleLoggingIn;

  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleCallbackRef = useRef<(response: { credential?: string }) => void>(() => {});

  const handleGoogleCredential = async (response: { credential?: string }) => {
    if (!response?.credential) return;
    try {
      const res = await googleApi({ credential: response.credential }).unwrap();
      dispatch(setAuthCredentials({ user: res.user, token: res.access_token }));
      navigate({ name: "chat" });
    } catch (err: any) {
      toast.error("Google sign-in failed. Please try again.");
    }
  };
  googleCallbackRef.current = handleGoogleCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    const init = () => {
      if (cancelled) return;
      const container = googleButtonRef.current;
      const gis = (window as unknown as { google?: GoogleIdentityServices }).google;
      if (!container || !gis?.accounts?.id) return;
      container.innerHTML = "";
      gis.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => googleCallbackRef.current(response),
        ux_mode: "popup",
        locale: language === "km" ? "km" : "en",
      });
      gis.accounts.id.renderButton(container, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        logo_alignment: "center",
        width: Math.min(container.offsetWidth || 320, 400),
      });
    };
    const gis = (window as unknown as { google?: GoogleIdentityServices }).google;
    if (gis?.accounts?.id) {
      init();
      return () => { cancelled = true; };
    }
    let script = document.getElementById("google-gsi-script") as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = "google-gsi-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", init);
    return () => {
      cancelled = true;
      script?.removeEventListener("load", init);
    };
  }, [language]);


  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === "signup") {
      if (!name.trim()) { toast.error(t.errName); return; }
      if (password.length < 6) { toast.error(t.errPassLen); return; }
      if (password !== confirmPassword) { toast.error(t.errPassMatch); return; }
      try {
        const res = await registerApi({ name: name.trim(), email: email.trim().toLowerCase(), password }).unwrap();
        dispatch(setAuthCredentials({ user: res.user, token: res.access_token }));
        navigate({ name: "chat" });
      } catch (err: any) {
        toast.error(authErrorMessage(err, language, t.errSignUp));
      }
    } else {
      if (!email.trim() || !password) { toast.error(t.errEmailPass); return; }
      try {
        const res = await loginApi({ email: email.trim().toLowerCase(), password }).unwrap();
        dispatch(setAuthCredentials({ user: res.user, token: res.access_token }));
        navigate({ name: "chat" });
      } catch (err: any) {
        toast.error(authErrorMessage(err, language, t.errSignIn));
      }
    }
  };

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-[#f9f7f2] dark:bg-basalt p-4 sm:p-6 lg:p-8 font-sans select-none">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-2xl border border-stone-200 dark:border-line-strong bg-[#f9f7f2] dark:bg-panel shadow-xl overflow-hidden">
        {/* Left Column: Branding Panel */}
        <div className="hidden lg:flex flex-col justify-between p-8 sm:p-10 bg-[#f5f1e6] dark:bg-panel">
          {/* Top: Logo */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-700/40 bg-[#f5f1e6]">
              <svg viewBox="0 0 24 24" className="h-6 w-6 text-amber-800" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-amber-900 dark:text-gold text-sm uppercase tracking-wide">SASTRA AI</span>
              <span className="text-xs text-stone-600 dark:text-stone-400 font-khmer">សាស្ត្រា</span>
            </div>
          </div>

          {/* Middle: Hero text */}
          <div className="flex-1 flex flex-col justify-center py-8">
            <p className="text-sm text-stone-600 dark:text-stone-400 font-khmer mb-2">
              {t.heroSubtitle}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-amber-900 dark:text-stone-100 leading-tight mb-4">
              Khmer Optical Character Recognition,<br />Build to digitize khmer handwritten.
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-md">
              {t.heroBody}
            </p>
          </div>

          {/* Bottom: Quote */}
          <div className="text-center">
            <span className="text-amber-700 dark:text-gold text-lg">◆</span>
            <p className="text-sm font-khmer text-stone-700 dark:text-stone-300 mt-2">{t.wisdomQuote}</p>
            <p className="text-xs uppercase tracking-widest text-stone-500 dark:text-stone-400 mt-1">{t.wisdomSub}</p>
          </div>
        </div>

        {/* Right Column: Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10 bg-[#f9f7f2] dark:bg-panel relative">
          {/* Language switch + Dark mode toggle */}
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <div className="flex items-center rounded-full border border-stone-200 dark:border-line overflow-hidden">
              <button
                type="button"
                onClick={() => switchLanguage("en")}
                aria-label="English"
                className={`px-2.5 py-1 text-base leading-none cursor-pointer transition-colors ${language === "en" ? "bg-amber-700" : "hover:bg-stone-200 dark:hover:bg-raised"}`}
              >
                🇺🇸
              </button>
              <button
                type="button"
                onClick={() => switchLanguage("km")}
                aria-label="Khmer"
                className={`px-2.5 py-1 text-base leading-none cursor-pointer transition-colors ${language === "km" ? "bg-amber-700" : "hover:bg-stone-200 dark:hover:bg-raised"}`}
              >
                🇰🇭
              </button>
            </div>
            <button type="button" onClick={() => dispatch(toggleTheme())} className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-raised transition-colors cursor-pointer">
              <Moon className="h-4 w-4" />
            </button>
          </div>

          <div className="max-w-sm mx-auto w-full">
            <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 mb-1">
              {mode === "signup" ? t.createAccount : t.welcomeBack}
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400 mb-6">
              {mode === "signup" ? t.signUpSubtitle : t.signInSubtitle}
            </p>

            {/* Google Sign-In Button */}
            {GOOGLE_CLIENT_ID ? (
              <div ref={googleButtonRef} className="w-full min-h-[40px] mb-4" />
            ) : (
              <button type="button" disabled className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-stone-200 bg-white py-2.5 text-sm font-medium text-stone-500 opacity-70 cursor-not-allowed mb-4">
                <span>{t.googleSignIn}</span>
              </button>
            )}

            {/* OR Divider */}
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px flex-1 bg-stone-200 dark:bg-line" />
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400">{t.or}</span>
              <div className="h-px flex-1 bg-stone-200 dark:bg-line" />
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-700 dark:text-stone-300">{t.fullName}</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.fullNamePlaceholder}
                      className="w-full rounded-lg border border-stone-200 dark:border-line bg-white dark:bg-surface py-2.5 pl-10 pr-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:border-amber-700 focus:outline-none focus:ring-1 focus:ring-amber-700 transition-all"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-stone-700 dark:text-stone-300">{t.email}</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    className="w-full rounded-lg border border-stone-200 dark:border-line bg-white dark:bg-surface py-2.5 pl-10 pr-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:border-amber-700 focus:outline-none focus:ring-1 focus:ring-amber-700 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-stone-700 dark:text-stone-300">{t.password}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="w-full rounded-lg border border-stone-200 dark:border-line bg-white dark:bg-surface py-2.5 pl-10 pr-10 text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:border-amber-700 focus:outline-none focus:ring-1 focus:ring-amber-700 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-stone-700 dark:text-stone-300">{t.confirmPassword}</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t.confirmPasswordPlaceholder}
                      className="w-full rounded-lg border border-stone-200 dark:border-line bg-white dark:bg-surface py-2.5 pl-10 pr-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:border-amber-700 focus:outline-none focus:ring-1 focus:ring-amber-700 transition-all"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-amber-700 hover:bg-amber-800 text-white py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoading ? "Processing..." : mode === "signin" ? t.signInBtn : t.createAccountBtn}
              </button>
            </form>

            {/* Footer link */}
            <p className="text-center text-sm text-stone-500 dark:text-stone-400 mt-6">
              {mode === "signup" ? t.alreadyHaveAccount : t.noAccount}{" "}
              <button
                type="button"
                onClick={() => navigate({ name: mode === "signup" ? "signin" : "signup" })}
                className="text-amber-700 dark:text-gold font-semibold hover:underline cursor-pointer"
              >
                {mode === "signup" ? t.logIn : t.signUp}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}