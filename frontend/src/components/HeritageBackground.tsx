import { memo } from "react";

/**
 * The home canvas: Khmer kbach scrollwork framing the edges, with PCB circuit
 * traces and a neural mesh fading inward. Decorative only; it never takes clicks.
 */
const GOLD = "#C8A97E";

/** Left-side circuit traces. Each ends in a hollow node; the right side mirrors them. */
const TRACES: { d: string; x: number; y: number }[] = [
  { d: "M 300 268 H 232 L 204 240 H 148", x: 148, y: 240 },
  { d: "M 300 292 H 244 L 212 260 H 124", x: 124, y: 260 },
  { d: "M 300 318 H 258 L 228 288 H 176", x: 176, y: 288 },
  { d: "M 300 344 H 272 L 240 312 H 208", x: 208, y: 312 },
  { d: "M 300 392 H 236 L 196 352 H 140", x: 140, y: 352 },
  { d: "M 300 420 H 252 L 214 382 H 168", x: 168, y: 382 },
  { d: "M 300 448 H 264 L 232 416 H 196", x: 196, y: 416 },
  { d: "M 300 476 H 248 L 210 438 H 154", x: 154, y: 438 },
];

const RIGHT_TRACES: { d: string; x: number; y: number }[] = [
  { d: "M 300 520 H 230 L 198 552 H 150", x: 150, y: 552 },
  { d: "M 300 548 H 246 L 214 580 H 178", x: 178, y: 580 },
  { d: "M 300 576 H 262 L 230 608 H 194", x: 194, y: 608 },
  { d: "M 300 604 H 244 L 206 642 H 158", x: 158, y: 642 },
  { d: "M 300 632 H 258 L 228 662 H 170", x: 170, y: 662 },
  { d: "M 300 660 H 236 L 200 696 H 132", x: 132, y: 696 },
];

const MESH_NODES: [number, number][] = [
  [0, 40], [46, 10], [92, 52], [140, 18], [182, 64], [228, 24],
  [70, 104], [126, 116], [190, 128], [28, 150], [104, 168], [164, 182],
];
const MESH_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [1, 6], [2, 6], [2, 7],
  [3, 7], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [7, 10], [7, 11], [8, 11], [9, 10], [10, 11],
];

function Mesh() {
  return (
    <g fill="none" stroke={GOLD} strokeWidth="0.8" opacity="0.4">
      {MESH_EDGES.map(([a, b], i) => (
        <line
          key={i}
          x1={MESH_NODES[a][0]}
          y1={MESH_NODES[a][1]}
          x2={MESH_NODES[b][0]}
          y2={MESH_NODES[b][1]}
        />
      ))}
      {MESH_NODES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.6 : 1.8} fill={GOLD} stroke="none" />
      ))}
    </g>
  );
}

function Petal() {
  return <path d="M0 0 C11 -14 13 -34 0 -54 C-13 -34 -11 -14 0 0 Z" fill="none" stroke={GOLD} strokeWidth="1.1" />;
}

/** A Khmer lotus rosette: layered pointed petals around a small seed. */
function Lotus() {
  return (
    <g>
      {[-72, -48, -24, 0, 24, 48, 72].map((deg) => (
        <g key={`o${deg}`} transform={`rotate(${deg}) scale(1.18)`} opacity="0.75">
          <Petal />
        </g>
      ))}
      {[-60, -36, -12, 12, 36, 60].map((deg) => (
        <g key={`i${deg}`} transform={`rotate(${deg}) scale(0.72)`}>
          <Petal />
        </g>
      ))}
      <circle r="5" fill="none" stroke={GOLD} strokeWidth="1.2" />
      <circle r="2" fill={GOLD} />
      {[-90, -45, 0, 45, 90, 135, 180, 225].map((deg) => (
        <g key={`tip${deg}`} transform={`rotate(${deg}) translate(0 -68)`}>
          <path d="M-7 0 Q0 -8 7 0 Q0 5 -7 0 Z" fill="none" stroke={GOLD} strokeWidth="0.9" />
        </g>
      ))}
    </g>
  );
}

/** A kbach flame leaf that curls back on itself. */
function FlameLeaf({ transform }: { transform: string }) {
  return (
    <g transform={transform} fill="none" stroke={GOLD} strokeWidth="1.2">
      <path d="M0 0 C28 -6 52 -26 58 -54 C38 -42 18 -40 4 -48 C16 -30 10 -12 0 0 Z" />
      <path d="M14 -12 C28 -18 40 -32 44 -46" strokeWidth="0.7" opacity="0.7" />
    </g>
  );
}

/** A corner spray: lotus + two flame leaves turning along both edges. */
function Corner({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <g opacity="0.85">
        <FlameLeaf transform="translate(28 28) rotate(8)" />
        <FlameLeaf transform="translate(28 28) rotate(82) scale(0.92)" />
        <FlameLeaf transform="translate(96 20) rotate(-12) scale(0.8)" />
        <FlameLeaf transform="translate(20 96) rotate(102) scale(0.8)" />
        <FlameLeaf transform="translate(140 24) rotate(16) scale(0.6)" />
        <FlameLeaf transform="translate(24 140) rotate(74) scale(0.6)" />
      </g>
      <g transform="translate(62 62) scale(0.8) rotate(45)">
        <Lotus />
      </g>
    </g>
  );
}

/** Edge scroll vine: repeating S-curves with small leaves between lotus motifs. */
function EdgeVine() {
  return (
    <g fill="none" stroke={GOLD} strokeWidth="1.1" opacity="0.65">
      <path d="M 180 44 C 230 24 270 24 320 44 C 270 64 230 64 180 44 Z" />
      <path d="M 320 44 C 370 24 410 24 460 44 C 410 64 370 64 320 44 Z" />
      <path d="M 460 44 C 510 24 550 24 600 44 C 550 64 510 64 460 44 Z" />
      {[230, 370, 510].map((x) => (
        <path key={x} d={`M ${x} 40 Q ${x + 10} 44 ${x} 50 Q ${x - 10} 44 ${x} 40 Z`} opacity="0.8" />
      ))}
    </g>
  );
}

export default memo(function HeritageBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 select-none overflow-hidden">
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <defs>
          <linearGradient id="kbach-fade-left" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.7" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kbach-fade-right" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.7" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kbach-fade-top" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kbach-fade-bottom" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="mask-left">
            <rect x="0" y="0" width="560" height="900" fill="url(#kbach-fade-left)" />
          </mask>
          <mask id="mask-right">
            <rect x="880" y="0" width="560" height="900" fill="url(#kbach-fade-right)" />
          </mask>
          <mask id="mask-top">
            <rect x="0" y="0" width="1440" height="140" fill="url(#kbach-fade-top)" />
          </mask>
          <mask id="mask-bottom">
            <rect x="0" y="760" width="1440" height="140" fill="url(#kbach-fade-bottom)" />
          </mask>
        </defs>

        {/* Inner heritage frame: two thin champagne lines that stop at the corner sprays */}
        <g stroke={GOLD} strokeWidth="1" opacity="0.4">
          <rect x="34" y="34" width="1372" height="832" />
          <rect x="46" y="46" width="1348" height="808" opacity="0.55" />
        </g>

        {/* Corner sprays */}
        <g opacity="0.9">
          <Corner transform="translate(0 0)" />
          <Corner transform="translate(1440 0) scale(-1 1)" />
          <Corner transform="translate(0 900) scale(1 -1)" />
          <Corner transform="translate(1440 900) scale(-1 -1)" />
        </g>

        {/* Top and bottom scroll vines, fading toward the center */}
        <g mask="url(#mask-top)">
          <EdgeVine />
        </g>
        <g mask="url(#mask-bottom)" transform="translate(0 900) scale(1 -1)">
          <EdgeVine />
        </g>

        {/* Side lotus medallions */}
        <g opacity="0.75">
          <g transform="translate(38 450) scale(1.35) rotate(-90)">
            <Lotus />
          </g>
          <g transform="translate(1402 450) scale(1.35) rotate(90)">
            <Lotus />
          </g>
          <g transform="translate(38 190) scale(0.55) rotate(-90)" opacity="0.7">
            <Lotus />
          </g>
          <g transform="translate(1402 190) scale(0.55) rotate(90)" opacity="0.7">
            <Lotus />
          </g>
          <g transform="translate(38 710) scale(0.55) rotate(-90)" opacity="0.7">
            <Lotus />
          </g>
          <g transform="translate(1402 710) scale(0.55) rotate(90)" opacity="0.7">
            <Lotus />
          </g>
        </g>

        {/* PCB circuit traces, bottom-right and bottom-left, fading inward */}
        <g mask="url(#mask-right)" stroke={GOLD} strokeWidth="1.25" opacity="0.55" transform="translate(1440 0) scale(-1 1)">
          {TRACES.map((t, i) => (
            <g key={`lr${i}`}>
              <path d={t.d} />
              <circle cx={t.x} cy={t.y} r="4" fill="#FAF8F5" />
            </g>
          ))}
          <g transform="translate(0 150) scale(1 -1)">
            {RIGHT_TRACES.map((t, i) => (
              <g key={`rr${i}`}>
                <path d={t.d} />
                <circle cx={t.x} cy={t.y} r="4" fill="#FAF8F5" />
              </g>
            ))}
          </g>
        </g>

        {/* Neural-network constellations in the top-right and bottom-left margins */}
        <g mask="url(#mask-right)">
          <g transform="translate(1216 120) scale(1.15)">
            <Mesh />
          </g>
        </g>
        <g mask="url(#mask-left)">
          <g transform="translate(86 632) scale(-1.1 1)">
            <Mesh />
          </g>
        </g>
      </svg>
    </div>
  );
});
