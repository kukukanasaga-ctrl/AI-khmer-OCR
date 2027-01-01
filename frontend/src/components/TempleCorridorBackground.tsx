import { memo } from "react";

const PILLARS = [
  { x: -38, y: 72, scale: 1.42 },
  { x: 104, y: 104, scale: 1.16 },
  { x: 248, y: 137, scale: 0.9 },
  { x: 365, y: 166, scale: 0.66 },
  { x: 458, y: 193, scale: 0.48 },
];

function Pillar({ x, y, scale }: (typeof PILLARS)[number]) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="temple-stone">
      <path d="M-40 76 Q50 -8 140 76 L124 94 Q50 34 -24 94 Z" />
      <path d="M-27 94 H127 V112 H-27 Z" />
      <path d="M-20 112 H120 V134 L105 147 V347 L123 365 V389 H-23 V365 L-5 347 V147 L-20 134 Z" />
      <path d="M-32 389 H132 V407 H-32 Z" />
      <path d="M-43 407 H143 V425 H-43 Z" />
      <path className="temple-stone-detail" d="M16 139 V352 M36 139 V352 M64 139 V352 M84 139 V352" />
      <path className="temple-stone-detail" d="M-19 120 H119 M-4 365 H104" />
    </g>
  );
}

function CorridorSide() {
  return (
    <g>
      <path className="temple-wall" d="M0 54 L540 246 V522 L0 586 Z" />
      <path className="temple-stone-detail" d="M0 88 L535 264 M0 115 L530 283 M0 475 L535 440" />
      <g className="temple-architecture" fill="none">
        <path d="M0 0 L544 244 M0 28 L512 226 M0 82 L478 214 M0 138 L438 204" />
        <path d="M45 0 L572 248 M130 0 L600 255 M220 0 L625 268" />
        <path d="M0 148 Q142 137 258 206 L458 277 M0 177 Q147 163 270 230 L460 292" />
        <path d="M0 530 Q198 511 430 466 M0 552 Q196 534 430 489" />
      </g>
      <g className="temple-window">
        <path d="M30 225 Q30 180 76 180 H129 Q175 180 175 225 V397 H30 Z" />
        <path d="M48 226 Q48 198 78 198 H127 Q157 198 157 226 V373 H48 Z" />
        <path d="M206 265 Q206 232 240 232 H277 Q311 232 311 265 V422 H206 Z" />
        <path d="M221 266 Q221 248 242 248 H275 Q296 248 296 266 V402 H221 Z" />
      </g>
      {PILLARS.map((pillar) => (
        <Pillar key={pillar.x} {...pillar} />
      ))}
    </g>
  );
}

export default memo(function TempleCorridorBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="temple-corridor-art absolute inset-0 h-full w-full opacity-[0.24] dark:opacity-100"
        fill="none"
      >
        <defs>
          <linearGradient id="temple-stone-fill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#46351f" />
            <stop offset="0.48" stopColor="#987949" />
            <stop offset="0.72" stopColor="#59442a" />
            <stop offset="1" stopColor="#292116" />
          </linearGradient>
          <linearGradient id="temple-wall-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8a693a" stopOpacity="0.48" />
            <stop offset="1" stopColor="#0b0b0b" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id="temple-edge-mask" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="white" stopOpacity="0.9" />
            <stop offset="0.23" stopColor="white" stopOpacity="0.62" />
            <stop offset="0.39" stopColor="white" stopOpacity="0.12" />
            <stop offset="0.5" stopColor="white" stopOpacity="0" />
            <stop offset="0.61" stopColor="white" stopOpacity="0.12" />
            <stop offset="0.77" stopColor="white" stopOpacity="0.62" />
            <stop offset="1" stopColor="white" stopOpacity="0.9" />
          </linearGradient>
          <radialGradient id="temple-floor-glow" cx="50%" cy="52%" r="52%">
            <stop offset="0" stopColor="#c69a4e" stopOpacity="0.28" />
            <stop offset="1" stopColor="#c69a4e" stopOpacity="0" />
          </radialGradient>
          <mask id="temple-edge-fade">
            <rect width="1440" height="900" fill="url(#temple-edge-mask)" />
          </mask>
        </defs>

        <g mask="url(#temple-edge-fade)">
          <CorridorSide />
          <g transform="translate(1440 0) scale(-1 1)">
            <CorridorSide />
          </g>
        </g>

        <path
          d="M720 474 L0 900 M720 474 L1440 900 M720 474 L220 900 M720 474 L1220 900"
          className="temple-floor-line"
        />
        <path
          d="M320 690 Q720 645 1120 690 M190 754 Q720 698 1250 754 M72 827 Q720 754 1368 827"
          className="temple-floor-line"
        />
        <ellipse cx="720" cy="556" rx="430" ry="280" fill="url(#temple-floor-glow)" />
      </svg>
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_48%_62%_at_50%_46%,rgba(255,249,235,0.34)_0%,rgba(243,237,226,0.06)_62%,rgba(99,77,44,0.16)_100%)] dark:bg-[radial-gradient(ellipse_48%_62%_at_50%_46%,rgba(18,16,12,0.14)_0%,rgba(7,8,8,0.24)_62%,rgba(5,6,7,0.56)_100%)]"
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_25%_48%_at_0%_58%,rgba(196,151,82,0.08),transparent_85%),radial-gradient(ellipse_25%_48%_at_100%_58%,rgba(196,151,82,0.08),transparent_85%)] dark:bg-[radial-gradient(ellipse_25%_48%_at_0%_58%,rgba(196,151,82,0.18),transparent_85%),radial-gradient(ellipse_25%_48%_at_100%_58%,rgba(196,151,82,0.18),transparent_85%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#fff8eb]/10 via-transparent to-[#625033]/10 dark:from-black/15 dark:to-black/40" />
    </div>
  );
});
