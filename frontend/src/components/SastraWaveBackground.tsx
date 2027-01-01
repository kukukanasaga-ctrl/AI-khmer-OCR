import { memo } from "react";

const SIDE_WAVE_COUNT = 16;
const BOTTOM_WAVE_COUNT = 13;
const MOBILE_WAVE_COUNT = 13;

function SideWaves() {
  return (
    <g fill="none" stroke="url(#sastra-wave-gold)" strokeLinecap="round" opacity="0.64">
      {Array.from({ length: SIDE_WAVE_COUNT }, (_, index) => {
        const offset = index * 11;
        return (
          <path
            key={index}
            d={`M -80 ${190 + offset}
              C ${48 - offset * 0.2} ${270 + offset * 0.5},
                ${40 + offset * 0.15} ${414 + offset * 0.42},
                ${150 + offset * 0.62} ${480 + offset * 0.28}
              C ${280 + offset * 0.85} ${526 + offset * 0.32},
                ${360 + offset * 0.85} ${652 + offset * 0.55},
                ${430 + offset * 1.25} 930`}
          />
        );
      })}
    </g>
  );
}

function BottomWaves() {
  return (
    <g fill="none" stroke="url(#sastra-wave-gold)" strokeLinecap="round" opacity="0.48">
      {Array.from({ length: BOTTOM_WAVE_COUNT }, (_, index) => {
        const offset = index * 10;
        return (
          <path
            key={index}
            d={`M ${360 + offset * 0.9} 930
              C ${472 + offset * 0.35} ${780 + offset * 4},
                ${548 + offset * 0.2} ${642 + offset * 3},
                720 ${654 + offset * 2.6}
              C ${892 - offset * 0.2} ${666 + offset * 3},
                ${968 - offset * 0.35} ${780 + offset * 4},
                ${1080 - offset * 0.9} 930`}
          />
        );
      })}
    </g>
  );
}

function MobileSideWaves() {
  return (
    <g fill="none" stroke="url(#sastra-mobile-wave-gold)" strokeLinecap="round" opacity="0.5">
      {Array.from({ length: MOBILE_WAVE_COUNT }, (_, index) => {
        const offset = index * 11;
        return (
          <path
            key={index}
            d={`M -35 ${190 + offset}
              C 22 ${272 + offset * 0.6},
                2 ${414 + offset * 0.35},
                ${25 + offset * 0.1} ${480 + offset * 0.42}
              C ${32 + offset * 0.1} ${544 + offset * 0.42},
                ${22 + offset * 0.12} ${660 + offset * 0.72},
                ${35 + offset * 0.2} 930`}
          />
        );
      })}
    </g>
  );
}

function MobileBottomWaves() {
  return (
    <g fill="none" stroke="url(#sastra-mobile-wave-gold)" strokeLinecap="round" opacity="0.4">
      {Array.from({ length: 11 }, (_, index) => {
        const offset = index * 9;
        return (
          <path
            key={index}
            d={`M ${-18 + offset * 7} 930
              C ${54 + offset * 4} ${790 + offset * 3},
                ${102 + offset * 2} ${680 + offset * 2},
                195 ${690 + offset * 2}
              C ${288 - offset * 2} ${700 + offset * 2},
                ${336 - offset * 4} ${790 + offset * 3},
                ${408 - offset * 7} 930`}
          />
        );
      })}
    </g>
  );
}

function FloralCorner({
  transform = "translate(14 580)",
  gradientId = "sastra-wave-gold",
}: {
  transform?: string;
  gradientId?: string;
}) {
  return (
    <g
      className="sastra-floral-corner"
      transform={transform}
      fill="none"
      stroke={`url(#${gradientId})`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 294 C31 270 45 249 48 226 C51 207 41 195 27 183 C12 170 14 150 29 139 C44 128 62 136 63 151 C64 160 57 166 50 161" />
      <path d="M12 294 C42 291 64 281 82 263 C98 247 104 224 124 210 C142 198 161 198 180 207" />
      <path d="M43 239 C22 234 9 219 9 200 C24 203 38 216 43 239 Z" />
      <path d="M81 263 C65 248 63 229 71 213 C84 224 89 243 81 263 Z" />
      <path d="M119 216 C113 197 120 180 134 170 C140 186 136 205 119 216 Z" />
      <path d="M153 204 C151 189 159 178 173 176 C173 190 166 201 153 204 Z" />
      <path d="M20 278 C38 281 54 277 68 268" />
      <path d="M31 288 C50 292 72 287 86 278" />
      <g transform="translate(43 262)">
        {Array.from({ length: 8 }, (_, index) => (
          <path
            key={index}
            d="M0 0 C-10 -8 -10 -19 0 -26 C10 -19 10 -8 0 0 Z"
            transform={`rotate(${index * 45})`}
          />
        ))}
        <circle r="4" />
      </g>
      <path d="M107 247 C101 235 103 224 112 218 C118 230 116 240 107 247 Z" />
      <path d="M109 246 C120 234 131 231 139 236 C131 246 120 249 109 246 Z" />
    </g>
  );
}

export default memo(function SastraWaveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="sastra-wave-art absolute inset-0 hidden h-full w-full opacity-[0.3] dark:opacity-100 md:block"
        fill="none"
      >
        <defs>
          <linearGradient
            id="sastra-wave-gold"
            x1="0"
            y1="0"
            x2="1440"
            y2="900"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#806744" stopOpacity="0.42" />
            <stop offset="0.48" stopColor="#D0B176" stopOpacity="0.8" />
            <stop offset="1" stopColor="#806744" stopOpacity="0.42" />
          </linearGradient>
          <linearGradient id="sastra-wave-edge-fade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="white" stopOpacity="0.72" />
            <stop offset="0.23" stopColor="white" stopOpacity="0.46" />
            <stop offset="0.4" stopColor="white" stopOpacity="0.1" />
            <stop offset="0.5" stopColor="white" stopOpacity="0" />
            <stop offset="0.6" stopColor="white" stopOpacity="0.1" />
            <stop offset="0.77" stopColor="white" stopOpacity="0.46" />
            <stop offset="1" stopColor="white" stopOpacity="0.72" />
          </linearGradient>
          <radialGradient id="sastra-wave-aura" cx="50%" cy="0%" r="70%">
            <stop offset="0" stopColor="#D4AF37" stopOpacity="0.2" />
            <stop offset="0.55" stopColor="#D4AF37" stopOpacity="0.055" />
            <stop offset="1" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
          <mask id="sastra-wave-edge-mask">
            <rect width="1440" height="900" fill="url(#sastra-wave-edge-fade)" />
          </mask>
        </defs>

        <ellipse cx="720" cy="0" rx="700" ry="450" fill="url(#sastra-wave-aura)" />

        <g mask="url(#sastra-wave-edge-mask)">
          <SideWaves />
          <g transform="translate(1440 0) scale(-1 1)">
            <SideWaves />
          </g>
        </g>

        <BottomWaves />
        <FloralCorner />
        <g transform="translate(1440 0) scale(-1 1)">
          <FloralCorner />
        </g>
      </svg>
      <svg
        viewBox="0 0 390 900"
        preserveAspectRatio="xMidYMid slice"
        className="sastra-wave-art absolute inset-0 block h-full w-full opacity-[0.3] dark:opacity-100 md:hidden"
        fill="none"
      >
        <defs>
          <linearGradient
            id="sastra-mobile-wave-gold"
            x1="0"
            y1="0"
            x2="390"
            y2="900"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#806744" stopOpacity="0.42" />
            <stop offset="0.5" stopColor="#D0B176" stopOpacity="0.8" />
            <stop offset="1" stopColor="#806744" stopOpacity="0.42" />
          </linearGradient>
          <radialGradient id="sastra-mobile-wave-aura" cx="50%" cy="0%" r="70%">
            <stop offset="0" stopColor="#D4AF37" stopOpacity="0.2" />
            <stop offset="0.55" stopColor="#D4AF37" stopOpacity="0.055" />
            <stop offset="1" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx="195" cy="0" rx="390" ry="450" fill="url(#sastra-mobile-wave-aura)" />
        <MobileSideWaves />
        <g transform="translate(390 0) scale(-1 1)">
          <MobileSideWaves />
        </g>
        <MobileBottomWaves />
        <FloralCorner transform="translate(-35 590) scale(0.65 1)" gradientId="sastra-mobile-wave-gold" />
        <g transform="translate(390 0) scale(-1 1)">
          <FloralCorner transform="translate(-35 590) scale(0.65 1)" gradientId="sastra-mobile-wave-gold" />
        </g>
      </svg>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_60%_at_50%_0%,rgba(246,233,201,0.18),transparent_85%)] dark:bg-[radial-gradient(ellipse_72%_60%_at_50%_0%,rgba(212,175,55,0.045),transparent_85%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#F3EDE2]/35 dark:to-[#07080B]/45" />
    </div>
  );
});
