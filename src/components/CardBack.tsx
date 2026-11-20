import type { PackData } from "@/lib/types";
import { CARD_H, CARD_W } from "@/lib/card";
import { shade } from "@/lib/color";
import { HOLO_GRADIENT } from "./CardView";

const CONDENSED = '"Barlow Condensed", "Barlow", sans-serif';
const BODY = '"Barlow", system-ui, sans-serif';

const SHINE =
  "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 70px, rgba(255,255,255,0.5) 70px, rgba(255,255,255,0.5) 96px, rgba(255,255,255,0) 96px, rgba(255,255,255,0) 150px, rgba(255,255,255,0.28) 150px, rgba(255,255,255,0.28) 160px)";

/**
 * Card back, 630 x 880 px like the front. Deliberately plain and full bleed:
 * home printers misalign the back side by 1 to 2 mm, so there are no thin borders
 * that would reveal the offset. Uses the pack data (series, school, color).
 */
export default function CardBack({ data, rounded = true }: { data: PackData; rounded?: boolean }) {
  const accent = data.accent || "#3b5bdb";
  return (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        borderRadius: rounded ? 36 : 0,
        background: `${SHINE}, ${HOLO_GRADIENT}`,
        padding: 22,
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
        fontFamily: BODY,
        color: "#fff",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 16,
          boxSizing: "border-box",
          position: "relative",
          overflow: "hidden",
          background: `radial-gradient(ellipse at 50% 38%, ${shade(accent, 0.25)} 0%, ${accent} 42%, ${shade(accent, -0.55)} 100%)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "54px 30px 50px",
        }}
      >
        {/* diagonal pattern */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 18px, rgba(255,255,255,0) 18px, rgba(255,255,255,0) 36px)",
          }}
        />

        <div
          style={{
            position: "relative",
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.4em",
            textTransform: "uppercase",
            opacity: 0.92,
            whiteSpace: "nowrap",
            paddingLeft: "0.4em",
          }}
        >
          {data.tagline}
        </div>

        {/* emblem */}
        <div
          style={{
            position: "relative",
            width: 300,
            height: 300,
            borderRadius: "50%",
            background: HOLO_GRADIENT,
            boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 252,
              height: 252,
              borderRadius: "50%",
              background: `radial-gradient(circle at 50% 35%, ${shade(accent, -0.15)}, ${shade(accent, -0.6)})`,
              border: "6px solid rgba(255,255,255,0.85)",
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="150" height="150" viewBox="0 0 120 120" aria-hidden>
              <polygon points="60,22 112,46 60,70 8,46" fill="#f6f1e4" />
              <path d="M28 60 V82 C28 90 44 98 60 98 C76 98 92 90 92 82 V60 L60 75 Z" fill="#f6f1e4" opacity="0.85" />
              <line x1="108" y1="50" x2="108" y2="84" stroke="#ffe7a0" strokeWidth="4" strokeLinecap="round" />
              <circle cx="108" cy="88" r="5" fill="#ffe7a0" />
            </svg>
          </div>
        </div>

        <div style={{ position: "relative", textAlign: "center", width: "100%" }}>
          <div
            style={{
              fontFamily: CONDENSED,
              fontWeight: 800,
              fontSize: 96,
              lineHeight: "96px",
              textTransform: "uppercase",
              textShadow: "0 5px 0 rgba(0,0,0,0.22)",
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            {data.series}
          </div>
          <div
            style={{
              marginTop: 14,
              fontFamily: CONDENSED,
              fontWeight: 700,
              fontSize: 34,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              opacity: 0.95,
            }}
          >
            {data.schoolName}
          </div>
        </div>
      </div>
    </div>
  );
}
