import type { PackData } from "@/lib/types";
import { PACK_H, PACK_W } from "@/lib/card";
import { shade } from "@/lib/color";
import { HOLO_GRADIENT } from "./CardView";

const CONDENSED = '"Barlow Condensed", "Barlow", sans-serif';
const BODY = '"Barlow", system-ui, sans-serif';
const CRIMP_H = 70;

/** Crimped foil edge: zigzag outer edge plus ridged seal. `bottom` mirrors it vertically. */
function Crimp({ bottom }: { bottom?: boolean }) {
  const zig = 14;
  const pts: string[] = [];
  const edge = 9;
  // outer edge (y=0 at the pack border), teeth every `zig` px
  for (let x = 0; x <= PACK_W; x += zig) {
    pts.push(`${x},${(x / zig) % 2 === 0 ? 0 : edge}`);
  }
  pts.push(`${PACK_W},${CRIMP_H}`, `0,${CRIMP_H}`);
  const ridges: number[] = [];
  for (let x = 4; x < PACK_W; x += 7) ridges.push(x);
  const id = bottom ? "b" : "t";
  return (
    <svg
      width={PACK_W}
      height={CRIMP_H}
      viewBox={`0 0 ${PACK_W} ${CRIMP_H}`}
      style={{
        position: "absolute",
        left: 0,
        [bottom ? "bottom" : "top"]: 0,
        transform: bottom ? "scaleY(-1)" : undefined,
        display: "block",
      }}
    >
      <defs>
        <linearGradient id={`foil-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9aa0ac" />
          <stop offset="0.25" stopColor="#eef0f5" />
          <stop offset="0.5" stopColor="#b3b9c6" />
          <stop offset="0.75" stopColor="#f6f7fb" />
          <stop offset="1" stopColor="#9aa0ac" />
        </linearGradient>
        <linearGradient id={`fade-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <polygon points={pts.join(" ")} fill={`url(#foil-${id})`} />
      {ridges.map((x) => (
        <g key={x}>
          <line x1={x} y1={edge} x2={x} y2={CRIMP_H} stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
          <line x1={x + 2.5} y1={edge} x2={x + 2.5} y2={CRIMP_H} stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" />
        </g>
      ))}
      <rect x="0" y="0" width={PACK_W} height={CRIMP_H} fill={`url(#fade-${id})`} />
    </svg>
  );
}

function HoloCard({ rotate, x, y, z }: { rotate: number; x: number; y: number; z: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 210,
        height: 294,
        borderRadius: 14,
        background: `repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 26px, rgba(255,255,255,0.55) 26px, rgba(255,255,255,0.55) 38px), ${HOLO_GRADIENT}`,
        boxShadow: "0 10px 26px rgba(0,0,0,0.35), 0 0 0 3px rgba(255,255,255,0.8)",
        transform: `rotate(${rotate}deg)`,
        zIndex: z,
        boxSizing: "border-box",
        padding: 9,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 8,
          background: "#f6f1e4",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          padding: 8,
        }}
      >
        <div style={{ height: 16, width: "60%", background: "#1d2433", borderRadius: 4 }} />
        <div
          style={{
            flex: 1,
            borderRadius: 6,
            background: "repeating-linear-gradient(45deg, #e6e0d0, #e6e0d0 10px, #ddd6c3 10px, #ddd6c3 20px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: CONDENSED,
            fontWeight: 800,
            fontSize: 70,
            color: "#b8b19b",
          }}
        >
          ?
        </div>
        <div style={{ height: 10, background: "rgba(29,36,51,0.25)", borderRadius: 3 }} />
        <div style={{ height: 10, width: "70%", background: "rgba(29,36,51,0.25)", borderRadius: 3 }} />
      </div>
    </div>
  );
}

export default function PackView({ data }: { data: PackData }) {
  const accent = data.accent || "#3b5bdb";
  return (
    <div
      style={{
        width: PACK_W,
        height: PACK_H,
        position: "relative",
        overflow: "hidden",
        fontFamily: BODY,
        color: "#fff",
        background: `radial-gradient(ellipse at 30% 25%, ${shade(accent, 0.35)} 0%, transparent 55%), linear-gradient(165deg, ${shade(accent, 0.15)} 0%, ${accent} 45%, ${shade(accent, -0.45)} 100%)`,
        flexShrink: 0,
      }}
    >
      {/* diagonal shine */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 120px, rgba(255,255,255,0.10) 120px, rgba(255,255,255,0.10) 170px)",
        }}
      />

      <Crimp />
      <Crimp bottom />

      {/* text top */}
      <div style={{ position: "absolute", top: CRIMP_H + 30, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.38em", textTransform: "uppercase", opacity: 0.9 }}>
          {data.tagline}
        </div>
        <div
          style={{
            fontFamily: CONDENSED,
            fontWeight: 800,
            fontSize: 118,
            lineHeight: "118px",
            textTransform: "uppercase",
            marginTop: 8,
            textShadow: "0 6px 0 rgba(0,0,0,0.22)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            padding: "0 30px",
          }}
        >
          {data.series}
        </div>
      </div>

      {/* three holo cards in the middle */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, height: 360 }}>
        <HoloCard rotate={-14} x={78} y={46} z={1} />
        <HoloCard rotate={14} x={412} y={46} z={1} />
        <HoloCard rotate={0} x={245} y={20} z={2} />
      </div>

      {/* count badge */}
      <div
        style={{
          position: "absolute",
          right: 46,
          top: 650,
          width: 118,
          height: 118,
          borderRadius: "50%",
          background: "#ffe066",
          color: "#1d2433",
          border: "5px solid #fff",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: CONDENSED,
          fontWeight: 800,
          transform: "rotate(8deg)",
          boxShadow: "0 8px 18px rgba(0,0,0,0.3)",
          zIndex: 5,
        }}
      >
        <span style={{ fontSize: 54, lineHeight: "50px" }}>{data.cardCount}</span>
        <span style={{ fontSize: 20, letterSpacing: "0.1em" }}>KARTEN</span>
      </div>

      {/* school name */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: CRIMP_H + 34, textAlign: "center" }}>
        <div style={{ width: 120, height: 4, background: "rgba(255,255,255,0.7)", margin: "0 auto 18px", borderRadius: 2 }} />
        <div
          style={{
            fontFamily: CONDENSED,
            fontWeight: 700,
            fontSize: 48,
            lineHeight: "52px",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            padding: "0 40px",
          }}
        >
          {data.schoolName}
        </div>
      </div>
    </div>
  );
}
