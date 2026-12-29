/** Copy for the signed-out screen (login page), in the two interface languages it offers. */
export type AuthLanguage = "en" | "km";

export interface AuthCopy {
  brand: string;
  tagline: string;
  heroEyebrow: string;
  heroTitle: string;
  heroBody: string;
  wisdomQuote: string;
  wisdomSub: string;
  signInTitle: string;
  signInSubtitle: string;
  signUpTitle: string;
  signUpSubtitle: string;
  fullName: string;
  fullNamePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  password: string;
  passwordPlaceholder: string;
  passwordHint: string;
  confirmPassword: string;
  confirmPasswordPlaceholder: string;
  signInBtn: string;
  signUpBtn: string;
  signingIn: string;
  creatingAccount: string;
  or: string;
  googleSignIn: string;
  noAccount: string;
  haveAccount: string;
  signUpLink: string;
  signInLink: string;
  copyright: string;
  showPassword: string;
  hidePassword: string;
  language: string;
  switchToLight: string;
  switchToDark: string;
  errName: string;
  errPassLen: string;
  errPassMatch: string;
  errEmailPass: string;
  errInvalidCredentials: string;
  errRegisterFailed: string;
  errGoogle: string;
}

export const AUTH_COPY: Record<AuthLanguage, AuthCopy> = {
  en: {
    brand: "SASTRA AI",
    tagline: "សាស្ត្រា",
    heroEyebrow: "Cambodian Artificial Intelligence Assistant",
    heroTitle: "Digitize Khmer handwriting, documents and knowledge.",
    heroBody:
      "Conversations, documents, learning and Cambodia-focused information — in Khmer and English, grounded in sources you can trust.",
    wisdomQuote: "«ចំណេះដឹងគឺជាអំណាច»",
    wisdomSub: "KNOWLEDGE IS POWER",
    signInTitle: "Welcome back",
    signInSubtitle: "Sign in to continue",
    signUpTitle: "Create your account",
    signUpSubtitle: "Sign up to get started",
    fullName: "Full name",
    fullNamePlaceholder: "Enter your full name",
    email: "Email",
    emailPlaceholder: "you@example.com",
    password: "Password",
    passwordPlaceholder: "Enter your password",
    passwordHint: "At least 6 characters",
    confirmPassword: "Confirm password",
    confirmPasswordPlaceholder: "Confirm your password",
    signInBtn: "Sign in",
    signUpBtn: "Create account",
    signingIn: "Signing in…",
    creatingAccount: "Creating account…",
    or: "OR",
    googleSignIn: "Continue with Google",
    noAccount: "New to Sastra AI?",
    haveAccount: "Already have an account?",
    signUpLink: "Create account",
    signInLink: "Sign in",
    copyright: "© 2026 Sastra AI. All rights reserved.",
    showPassword: "Show password",
    hidePassword: "Hide password",
    language: "Language",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    errName: "Please enter your full name",
    errPassLen: "Password must be at least 6 characters",
    errPassMatch: "Passwords do not match",
    errEmailPass: "Please enter your email and password",
    errInvalidCredentials: "Incorrect email or password.",
    errRegisterFailed: "We couldn't create your account. Please try again.",
    errGoogle: "Google sign-in failed. Please try again.",
  },
  km: {
    brand: "SASTRA AI",
    tagline: "សាស្ត្រា",
    heroEyebrow: "ជំនួយការបញ្ញាសិប្បនិម្មិតកម្ពុជា",
    heroTitle: "បំប្លែងអក្សរសរសេរដៃ ឯកសារ និងចំណេះដឹងខ្មែរ ទៅជាឌីជីថល។",
    heroBody:
      "ការសន្ទនា ឯកសារ ការរៀនសូត្រ និងព័ត៌មានអំពីកម្ពុជា — ជាភាសាខ្មែរ និងអង់គ្លេស ដោយផ្អែកលើប្រភពដែលអ្នកទុកចិត្តបាន។",
    wisdomQuote: "«ចំណេះដឹងគឺជាអំណាច»",
    wisdomSub: "KNOWLEDGE IS POWER",
    signInTitle: "សូមស្វាគមន៍ការត្រឡប់មកវិញ",
    signInSubtitle: "ចូលគណនីដើម្បីបន្ត",
    signUpTitle: "បង្កើតគណនីរបស់អ្នក",
    signUpSubtitle: "ចុះឈ្មោះដើម្បីចាប់ផ្តើម",
    fullName: "ឈ្មោះពេញ",
    fullNamePlaceholder: "បញ្ចូលឈ្មោះពេញរបស់អ្នក",
    email: "អ៊ីមែល",
    emailPlaceholder: "you@example.com",
    password: "ពាក្យសម្ងាត់",
    passwordPlaceholder: "បញ្ចូលពាក្យសម្ងាត់",
    passwordHint: "យ៉ាងហោចណាស់ ៦ តួអក្សរ",
    confirmPassword: "ផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់",
    confirmPasswordPlaceholder: "បញ្ចូលពាក្យសម្ងាត់ម្តងទៀត",
    signInBtn: "ចូលគណនី",
    signUpBtn: "បង្កើតគណនី",
    signingIn: "កំពុងចូលគណនី…",
    creatingAccount: "កំពុងបង្កើតគណនី…",
    or: "ឬ",
    googleSignIn: "បន្តជាមួយ Google",
    noAccount: "មិនទាន់មានគណនីទេ?",
    haveAccount: "មានគណនីរួចហើយ?",
    signUpLink: "បង្កើតគណនី",
    signInLink: "ចូលគណនី",
    copyright: "© 2026 Sastra AI. រក្សាសិទ្ធិគ្រប់យ៉ាង។",
    showPassword: "បង្ហាញពាក្យសម្ងាត់",
    hidePassword: "លាក់ពាក្យសម្ងាត់",
    language: "ភាសា",
    switchToLight: "ប្តូរទៅផ្ទាំងភ្លឺ",
    switchToDark: "ប្តូរទៅផ្ទាំងងងឹត",
    errName: "សូមបញ្ចូលឈ្មោះពេញរបស់អ្នក",
    errPassLen: "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងហោចណាស់ ៦ តួអក្សរ",
    errPassMatch: "ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ",
    errEmailPass: "សូមបញ្ចូលអ៊ីមែល និងពាក្យសម្ងាត់របស់អ្នក",
    errInvalidCredentials: "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។",
    errRegisterFailed: "មិនអាចបង្កើតគណនីបានទេ។ សូមព្យាយាមម្តងទៀត។",
    errGoogle: "ការចូលដោយ Google បរាជ័យ។ សូមព្យាយាមម្តងទៀត។",
  },
};
