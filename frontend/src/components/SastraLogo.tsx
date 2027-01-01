import type { CSSProperties } from "react";

const LETTERS = ["S", "A", "S", "T", "R", "A"] as const;

/**
 * The Sastra wordmark, drawn in code (no image file). A gold gradient serif
 * "SASTRA" sits under a lotus rising from an open book. The letters load up
 * once every 3 seconds, in a loop (see `.sastra-*` in index.css).
 */
export default function SastraLogo({ className = "" }: { className?: string }) {
  return (
    <div
      className={`sastra-logo select-none ${className}`.trim()}
      aria-hidden="true"
      data-testid="sastra-logo"
    >
      <svg
        className="sastra-emblem h-9 w-auto"
        viewBox="0 0 96 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sastra-emblem-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBF1C0" />
            <stop offset="45%" stopColor="#E3B23C" />
            <stop offset="100%" stopColor="#A97211" />
          </linearGradient>
        </defs>

        {/* Rays above the lotus */}
        <g stroke="#D9A531" strokeWidth="1.4" strokeLinecap="round" opacity="0.85">
          <path d="M48 3 V10" />
          <path d="M36 6 L40 12" />
          <path d="M60 6 L56 12" />
          <path d="M27 12 L34 16" />
          <path d="M69 12 L62 16" />
        </g>

        {/* Lotus */}
        <g
          stroke="url(#sastra-emblem-gold)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="rgba(227,178,60,0.18)"
        >
          <path d="M48 14 C43 20 43 28 48 33 C53 28 53 20 48 14 Z" />
          <path d="M48 33 C39 31 34 25 36 17 C42 19 46 25 48 33 Z" />
          <path d="M48 33 C57 31 62 25 60 17 C54 19 50 25 48 33 Z" />
          <path d="M48 33 C40 34 33 31 30 26 C36 25 43 28 48 33 Z" />
          <path d="M48 33 C56 34 63 31 66 26 C60 25 53 28 48 33 Z" />
        </g>

        {/* Open book */}
        <g
          stroke="url(#sastra-emblem-gold)"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path
            d="M12 36 Q28 29 48 34 Q68 29 84 36 L84 43 Q68 36 48 41 Q28 36 12 43 Z"
            fill="rgba(251,241,192,0.35)"
          />
          <path d="M48 34 V41" />
        </g>
      </svg>

      <div className="sastra-wordmark mt-1">
        {LETTERS.map((letter, index) => (
          <span
            key={`${letter}-${index}`}
            className="sastra-letter"
            style={{ "--i": index } as CSSProperties}
          >
            {letter}
          </span>
        ))}
      </div>
    </div>
  );
}
