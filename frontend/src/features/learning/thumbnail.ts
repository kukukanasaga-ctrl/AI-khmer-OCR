/**
 * Cover picture for a major's card. There is no photo per major on the server, so a
 * ready-made card artwork is picked from the major's category (and its id as a tie-breaker).
 */
const IMAGES = [
  "/images/cards/card-angkor.webp",
  "/images/cards/card-economy.webp",
  "/images/cards/card-tech.webp",
  "/images/cards/card-language.webp",
  "/images/cards/card-history.webp",
] as const;

const BY_CATEGORY: Record<string, string> = {
  technology: "/images/cards/card-tech.webp",
  engineering: "/images/cards/card-tech.webp",
  science: "/images/cards/card-tech.webp",
  business: "/images/cards/card-economy.webp",
  languages: "/images/cards/card-language.webp",
  social: "/images/cards/card-history.webp",
  arts: "/images/cards/card-history.webp",
  health: "/images/cards/card-angkor.webp",
  agriculture: "/images/cards/card-angkor.webp",
};

function hash(text: string): number {
  let n = 0;
  for (const ch of text) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n;
}

export function majorThumbnail(major: { id: string; category?: string }): string {
  const byCategory = major.category ? BY_CATEGORY[major.category] : undefined;
  return byCategory ?? IMAGES[hash(major.id) % IMAGES.length];
}
