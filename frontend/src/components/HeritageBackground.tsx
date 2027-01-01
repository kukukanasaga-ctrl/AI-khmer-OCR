import { memo, type CSSProperties } from "react";

/**
 * The home canvas: champagne-gold Khmer lotus mandalas with kbach scrollwork
 * along the outer edges, vertical PCB traces beside them, and neural-mesh
 * constellations in the top-right and bottom-left. Decorative only.
 */
const GOLD = "#B89258";

/** Vertical circuit traces on the left edge; the right side mirrors them. */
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

/** A Khmer lotus mandala: layered pointed petals around a small seed. */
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

/** One side's ornament: a tall mandala, lotus buds, and vertical circuit traces. */
function SideOrnament() {
  return (
    <g>
      {/* Tall lotus mandala, cut by the edge like the design */}
      <g transform="translate(-6 450) scale(1.75) rotate(-90)" opacity="0.8">
        <Lotus />
      </g>
      <g transform="translate(-14 122) scale(0.72) rotate(-90)" opacity="0.75">
        <Lotus />
      </g>
      <g transform="translate(-14 786) scale(0.72) rotate(-90)" opacity="0.75">
        <Lotus />
      </g>

      {/* Kbach curls turning inward around the mandala */}
      <g opacity="0.8">
        <FlameLeaf transform="translate(22 320) rotate(-20) scale(0.65)" />
        <FlameLeaf transform="translate(20 580) rotate(-160) scale(0.65)" />
        <FlameLeaf transform="translate(74 38) rotate(28) scale(0.55)" />
        <FlameLeaf transform="translate(74 862) rotate(152) scale(0.55)" />
        <FlameLeaf transform="translate(20 214) rotate(-130) scale(0.5)" />
        <FlameLeaf transform="translate(20 686) rotate(-50) scale(0.5)" />
      </g>

      {/* Vertical circuit traces beside the mandala: RGB neon with a heartbeat pulse */}
      <g stroke="url(#hb-rgb-line)" strokeWidth="1.4" opacity="0.45">
        <g transform="translate(0 30)">
          {TRACES.map((t, i) => (
            <g
              key={`l${i}`}
              className="hb-circuit"
              style={{ "--hb-delay": `${i * 0.08}s` } as CSSProperties}
            >
              <path d={t.d} />
              <circle className="hb-node" cx={t.x} cy={t.y} r="4" fill="#FAF8F5" />
            </g>
          ))}
          <g transform="translate(0 900) scale(1 -1)">
            {TRACES.map((t, i) => (
              <g
                key={`lb${i}`}
                className="hb-circuit"
                style={{ "--hb-delay": `${i * 0.08}s` } as CSSProperties}
              >
                <path d={t.d} />
                <circle className="hb-node" cx={t.x} cy={t.y} r="4" fill="#FAF8F5" />
              </g>
            ))}
          </g>
        </g>
      </g>
    </g>
  );
}

export default memo(function HeritageBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="hb-art hidden h-full w-full md:block"
        fill="none"
      >
        <defs>
          <linearGradient id="hb-rgb-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF7A8A" />
            <stop offset="30%" stopColor="#FFC371" />
            <stop offset="55%" stopColor="#86EFAC" />
            <stop offset="78%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
          <linearGradient id="hb-fade-tr" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hb-fade-bl" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="hb-mask-tr">
            <rect x="960" y="0" width="480" height="360" fill="url(#hb-fade-tr)" />
          </mask>
          <mask id="hb-mask-bl">
            <rect x="0" y="540" width="480" height="360" fill="url(#hb-fade-bl)" />
          </mask>
        </defs>

        {/* Left and mirrored right side ornaments */}
        <SideOrnament />
        <g transform="translate(1440 0) scale(-1 1)">
          <SideOrnament />
        </g>

        {/* Neural-network constellations: top-right and bottom-left */}
        <g mask="url(#hb-mask-tr)">
          <g transform="translate(1140 52) scale(1.35)">
            <Mesh />
          </g>
        </g>
        <g mask="url(#hb-mask-bl)">
          <g transform="translate(96 656) scale(1.35)">
            <Mesh />
          </g>
        </g>
      </svg>
    </div>
  );
});
