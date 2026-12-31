import { useState, useRef, useCallback, useEffect } from "react";

export type SpeechLang = "km-KH" | "en-US";

const LANG_LABELS: Record<SpeechLang, string> = {
  "km-KH": "ភាសាខ្មែរ",
  "en-US": "English",
};

export function getLangLabel(lang: SpeechLang): string {
  return LANG_LABELS[lang];
}

export interface UseSpeechRecognitionOptions {
  /** Called once with the whole transcript when recognition ends */
  onResult?: (transcript: string) => void;
  /** Called on error */
  onError?: (error: string) => void;
}

export interface UseSpeechRecognitionReturn {
  /** Whether the browser supports SpeechRecognition */
  supported: boolean;
  /** Whether we are currently listening */
  listening: boolean;
  /** Current interim transcript (real-time) */
  interim: string;
  /** The language being recognized */
  lang: SpeechLang;
  /** Set the recognition language (ends an active session so the new language applies) */
  setLang: (lang: SpeechLang) => void;
  /** Start listening */
  start: () => void;
  /** Stop listening; the transcript is delivered when recognition ends */
  stop: () => void;
  /** Toggle between Khmer and English */
  toggleLang: () => void;
}

/**
 * Hook wrapping the Web Speech API (SpeechRecognition) for Khmer & English.
 * Falls back gracefully if the API is not available.
 */
export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions = {},
): UseSpeechRecognitionReturn {
  const { onResult, onError } = options;

  const [supported] = useState(() => {
    return !!(
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition)
    );
  });
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [lang, setLangState] = useState<SpeechLang>("km-KH");

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const finalRef = useRef("");
  const interimRef = useRef("");
  const deliveredRef = useRef(false);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (!recognition) return;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try { recognition.abort(); } catch { /* noop */ }
    };
  }, []);

  const initRecognition = useCallback((): SpeechRecognition | null => {
    if (!supported) return null;
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) return null;

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    return recognition;
  }, [supported, lang]);

  /** Hands the accumulated text to the caller exactly once per session. */
  const deliver = useCallback(() => {
    if (deliveredRef.current) return;
    deliveredRef.current = true;
    const transcript = `${finalRef.current} ${interimRef.current}`.trim();
    finalRef.current = "";
    interimRef.current = "";
    setInterim("");
    if (transcript) onResult?.(transcript);
  }, [onResult]);

  const detach = useCallback((recognition: SpeechRecognition) => {
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try { recognition.abort(); } catch { /* noop */ }
  }, []);

  const start = useCallback(() => {
    if (!supported) {
      onError?.("Speech recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    // Clean up previous instance: its handlers must not deliver into this session.
    if (recognitionRef.current) {
      detach(recognitionRef.current);
      recognitionRef.current = null;
    }

    const recognition = initRecognition();
    if (!recognition) {
      onError?.("Speech recognition is not supported in this browser.");
      return;
    }

    finalRef.current = "";
    interimRef.current = "";
    deliveredRef.current = false;
    setInterim("");

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimText = "";
      let finalText = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interimText += result[0].transcript;
        }
      }

      if (finalText) {
        finalRef.current += finalText;
      }
      interimRef.current = interimText;
      setInterim(interimText);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.warn("Speech recognition error:", event.error, event.message);
      setListening(false);

      const messages: Record<string, string> = {
        "not-allowed": "Microphone access was denied. Please allow microphone permissions and try again.",
        "no-speech": "No speech detected. Please try again.",
        "audio-capture": "No microphone found. Please connect a microphone.",
        "language-not-supported": `Language "${lang}" is not supported for speech recognition. Try English instead.`,
        "network": "Network error during speech recognition.",
        "aborted": "",
        "service-not-allowed": "Speech service is not available.",
      };
      const msg = messages[event.error] || `Speech error: ${event.error}`;
      if (msg) onError?.(msg);
    };

    // Recognition ends on its own or after stop(); either way this is the only place the
    // transcript is delivered, so the last words are never dropped or sent twice.
    recognition.onend = () => {
      setListening(false);
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      deliver();
    };

    try {
      recognition.start();
      setListening(true);
      recognitionRef.current = recognition;
    } catch (err) {
      console.error("Failed to start speech recognition:", err);
      onError?.("Failed to start speech recognition. Please try again.");
      setListening(false);
    }
  }, [supported, initRecognition, onError, lang, detach, deliver]);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setListening(false);
      return;
    }
    try {
      recognition.stop();
    } catch {
      // Already stopped: nothing will fire onend, so deliver what we have.
      recognitionRef.current = null;
      setListening(false);
      deliver();
    }
  }, [deliver]);

  const setLang = useCallback((newLang: SpeechLang) => {
    // An active session keeps the language it started with, so end it first.
    const recognition = recognitionRef.current;
    if (recognition) {
      try { recognition.stop(); } catch { /* noop */ }
    }
    setLangState(newLang);
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "km-KH" ? "en-US" : "km-KH");
  }, [lang, setLang]);

  return {
    supported,
    listening,
    interim,
    lang,
    setLang,
    start,
    stop,
    toggleLang,
  };
}
