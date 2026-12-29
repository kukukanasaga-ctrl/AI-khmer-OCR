import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, Moon, Sun, User } from "lucide-react";
import { setAuthCredentials, setAuthMode } from "./authSlice";
import { toggleTheme } from "../theme/themeSlice";
import { useGoogleLoginMutation, useLoginMutation, useRegisterMutation } from "./authApi";
import { authErrorMessage } from "./authErrors";
import { AUTH_COPY, type AuthLanguage } from "./authCopy";
import AuthBrand from "./AuthBrand";
import AuthBrandPanel from "./AuthBrandPanel";
import type { RootState } from "../../store";

const GOOGLE_CLIENT_ID = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_CLIENT_ID ?? ""
).trim();

const INPUT =
  "w-full rounded-lg border border-stone-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-stone-900 placeholder-stone-400 transition-all focus:border-amber-700 focus:outline-none focus:ring-1 focus:ring-amber-700 disabled:opacity-60 dark:border-line dark:bg-surface dark:text-stone-100";
const INPUT_INVALID = "border-red-400 focus:border-red-500 focus:ring-red-500 dark:border-red-500/60";
const ICON = "absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400";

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

type FieldKey = "name" | "email" | "password" | "confirmPassword" | "form";
type FieldErrors = Partial<Record<FieldKey, string>>;

/** One labelled field, with its validation message directly underneath. */
function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-stone-700 dark:text-stone-300">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : (
        hint && <p className="text-[11px] text-stone-500 dark:text-stone-400">{hint}</p>
      )}
    </div>
  );
}

export default function LoginPage() {
  const dispatch = useDispatch();
  const { authMode } = useSelector((s: RootState) => s.auth);
  const isDark = useSelector((s: RootState) => s.theme.current === "dark");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [language, setLanguage] = useState<AuthLanguage>(() => {
    return (localStorage.getItem("sastra_lang") as AuthLanguage) || "km";
  });

  const switchLanguage = (lang: AuthLanguage) => {
    setLanguage(lang);
    localStorage.setItem("sastra_lang", lang);
  };

  const t = AUTH_COPY[language];
  const isSignup = authMode === "signup";

  const [loginApi, { isLoading: isLoggingIn }] = useLoginMutation();
  const [registerApi, { isLoading: isRegistering }] = useRegisterMutation();
  const [googleApi, { isLoading: isGoogleLoggingIn }] = useGoogleLoginMutation();

  const isLoading = isLoggingIn || isRegistering || isGoogleLoggingIn;

  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleCallbackRef = useRef<(response: { credential?: string }) => void>(() => {});

  /** Drop the messages for these fields (and any server error) as soon as the person edits. */
  const clearError = (...fields: FieldKey[]) =>
    setErrors((prev) => {
      if (fields.every((field) => !prev[field])) return prev;
      const next = { ...prev };
      for (const field of fields) delete next[field];
      return next;
    });

  const handleGoogleCredential = async (response: { credential?: string }) => {
    if (!response?.credential) return;
    clearError("form");
    try {
      const res = await googleApi({ credential: response.credential }).unwrap();
      dispatch(setAuthCredentials({ user: res.user, token: res.access_token }));
    } catch {
      setErrors({ form: t.errGoogle });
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
    if (isLoading) return;

    const next: FieldErrors = {};
    if (isSignup) {
      if (!name.trim()) next.name = t.errName;
      if (password.length < 6) next.password = t.errPassLen;
      else if (password !== confirmPassword) next.confirmPassword = t.errPassMatch;
    } else if (!email.trim() || !password) {
      next.form = t.errEmailPass;
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});

    try {
      if (isSignup) {
        const res = await registerApi({ name: name.trim(), email: email.trim().toLowerCase(), password }).unwrap();
        dispatch(setAuthCredentials({ user: res.user, token: res.access_token }));
      } else {
        const res = await loginApi({ email: email.trim().toLowerCase(), password }).unwrap();
        dispatch(setAuthCredentials({ user: res.user, token: res.access_token }));
      }
    } catch (err) {
      const status = (err as { status?: unknown }).status;
      const message = isSignup
        ? authErrorMessage(err, language, t.errRegisterFailed)
        : status === 401
          ? t.errInvalidCredentials
          : authErrorMessage(err, language, t.errInvalidCredentials);
      setErrors({ form: message });
    }
  };

  const switchMode = () => {
    clearError("name", "email", "password", "confirmPassword", "form");
    dispatch(setAuthMode(isSignup ? "signin" : "signup"));
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#f9f7f2] px-4 py-6 font-sans sm:px-8 sm:py-8 dark:bg-basalt">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-stone-200 bg-[#f9f7f2] shadow-xl lg:grid-cols-2 dark:border-line-strong dark:bg-panel">
        <AuthBrandPanel copy={t} />

        {/* Form panel */}
        <div className="flex flex-col justify-center bg-[#f9f7f2] p-6 sm:p-8 lg:p-10 dark:bg-panel">
          {/* Brand for phones (the left panel is hidden there) + language and theme controls */}
          <div className="mb-6 flex items-start justify-between gap-3">
            <AuthBrand className="lg:invisible" />
            <div className="flex shrink-0 items-center gap-2">
              <div
                role="group"
                aria-label={t.language}
                className="flex items-center overflow-hidden rounded-full border border-stone-200 dark:border-line"
              >
                <button
                  type="button"
                  onClick={() => switchLanguage("en")}
                  aria-label="English"
                  aria-pressed={language === "en"}
                  className={`px-2.5 py-1 text-base leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/50 cursor-pointer ${language === "en" ? "bg-amber-700" : "hover:bg-stone-200 dark:hover:bg-raised"}`}
                >
                  <span aria-hidden="true">🇺🇸</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchLanguage("km")}
                  aria-label="ភាសាខ្មែរ"
                  aria-pressed={language === "km"}
                  className={`px-2.5 py-1 text-base leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/50 cursor-pointer ${language === "km" ? "bg-amber-700" : "hover:bg-stone-200 dark:hover:bg-raised"}`}
                >
                  <span aria-hidden="true">🇰🇭</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => dispatch(toggleTheme())}
                aria-label={isDark ? t.switchToLight : t.switchToDark}
                title={isDark ? t.switchToLight : t.switchToDark}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/50 dark:text-stone-300 dark:hover:bg-raised cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-sm">
            <h2 className="mb-1 font-heading text-2xl font-bold text-stone-900 dark:text-stone-100">
              {isSignup ? t.signUpTitle : t.signInTitle}
            </h2>
            <p className="mb-6 text-sm text-stone-500 dark:text-stone-400">
              {isSignup ? t.signUpSubtitle : t.signInSubtitle}
            </p>

            {/* Google sign-in is only offered when it is configured for this build. */}
            {GOOGLE_CLIENT_ID && (
              <>
                <div ref={googleButtonRef} className="mb-4 min-h-[40px] w-full" />
                <div className="mb-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-stone-200 dark:bg-line" />
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">{t.or}</span>
                  <div className="h-px flex-1 bg-stone-200 dark:bg-line" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignup && (
                <Field id="auth-name" label={t.fullName} error={errors.name}>
                  <div className="relative">
                    <User className={ICON} aria-hidden="true" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      autoComplete="name"
                      disabled={isLoading}
                      value={name}
                      onChange={(e) => { setName(e.target.value); clearError("name"); }}
                      placeholder={t.fullNamePlaceholder}
                      aria-invalid={!!errors.name}
                      aria-describedby={errors.name ? "auth-name-error" : undefined}
                      className={`${INPUT} ${errors.name ? INPUT_INVALID : ""}`}
                    />
                  </div>
                </Field>
              )}

              <Field id="auth-email" label={t.email} error={errors.email}>
                <div className="relative">
                  <Mail className={ICON} aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="username"
                    disabled={isLoading}
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); clearError("email", "form"); }}
                    placeholder={t.emailPlaceholder}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "auth-email-error" : undefined}
                    className={`${INPUT} ${errors.email ? INPUT_INVALID : ""}`}
                  />
                </div>
              </Field>

              <Field
                id="auth-password"
                label={t.password}
                error={errors.password}
                hint={isSignup ? t.passwordHint : undefined}
              >
                <div className="relative">
                  <Lock className={ICON} aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    disabled={isLoading}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); clearError("password", "form"); }}
                    placeholder={t.passwordPlaceholder}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? "auth-password-error" : undefined}
                    className={`${INPUT} pr-10 ${errors.password ? INPUT_INVALID : ""}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? t.hidePassword : t.showPassword}
                    title={showPassword ? t.hidePassword : t.showPassword}
                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 transition-colors hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/50 dark:hover:text-stone-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {isSignup && (
                <Field id="auth-confirm" label={t.confirmPassword} error={errors.confirmPassword}>
                  <div className="relative">
                    <Lock className={ICON} aria-hidden="true" />
                    <input
                      id="auth-confirm"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      disabled={isLoading}
                      value={confirmPassword}
                      onChange={(e) => { setConfirmPassword(e.target.value); clearError("confirmPassword"); }}
                      placeholder={t.confirmPasswordPlaceholder}
                      aria-invalid={!!errors.confirmPassword}
                      aria-describedby={errors.confirmPassword ? "auth-confirm-error" : undefined}
                      className={`${INPUT} ${errors.confirmPassword ? INPUT_INVALID : ""}`}
                    />
                  </div>
                </Field>
              )}

              {errors.form && (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-300/70 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.form}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                aria-busy={isLoading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer dark:focus-visible:ring-offset-panel"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {isLoading ? (isSignup ? t.creatingAccount : t.signingIn) : isSignup ? t.signUpBtn : t.signInBtn}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">
              {isSignup ? t.haveAccount : t.noAccount}{" "}
              <button
                type="button"
                onClick={switchMode}
                className="font-semibold text-amber-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/50 dark:text-gold cursor-pointer"
              >
                {isSignup ? t.signInLink : t.signUpLink}
              </button>
            </p>

            <p className="mt-8 text-center text-[11px] text-stone-400 dark:text-stone-500">{t.copyright}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
