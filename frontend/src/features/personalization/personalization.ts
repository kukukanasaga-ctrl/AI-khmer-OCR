/** Local personalization preferences: what Sastra AI calls you and how it should answer. */
export const NICKNAME_KEY = "sastra_nickname";
export const CUSTOM_INSTRUCTIONS_KEY = "sastra_custom_instructions";

function read(key: string): string {
  try {
    return localStorage.getItem(key)?.trim() || "";
  } catch {
    return "";
  }
}

function write(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* storage can be unavailable in private mode */
  }
}

export function loadNickname(): string {
  return read(NICKNAME_KEY);
}

export function saveNickname(value: string) {
  write(NICKNAME_KEY, value.trim());
}

export function loadCustomInstructions(): string {
  return read(CUSTOM_INSTRUCTIONS_KEY);
}

export function saveCustomInstructions(value: string) {
  write(CUSTOM_INSTRUCTIONS_KEY, value.trim());
}
