import type { CSSProperties } from "react";
import type { CardData } from "@/lib/types";
import { CARD_H, CARD_W, PHOTO_H, PHOTO_W, normalizeCard } from "@/lib/card";

// All styling is inline on purpose: html-to-image copies computed styles into the
// export, so preview and PNG/PDF stay identical regardless of Tailwind or page CSS.

const INK = "#1d2433";
const PANEL = "#f6f1e4";
const CONDENSED = '"Barlow Condensed", "Barlow", sans-serif';
const BODY = '"Barlow", system-ui, sans-serif';

export const HOLO_GRADIENT =
  "linear-gradient(135deg, #bcd0ff, #f4b8e4, #ffe7a0, #aef0dc, #bcd0ff)";

const SHINE =
  "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 70px, rgba(255,255,255,0.5) 70px, rgba(255,255,255,0.5) 96px, rgba(255,255,255,0) 96px, rgba(255,255,255,0) 150px, rgba(255,255,255,0.28) 150px, rgba(255,255,255,0.28) 160px)";

function Dots({ n, color }: { n: number; color: string }) {
  return (
    <div style={{ display: "flex", gap: 4, width: 58, flexShrink: 0 }}>
      {Array.from({ length: n }).map((_, i) => (
        <div
          key={i}
          style={{
            width: 15,
            height: 15,
            borderRadius: "50%",
            background: color,
            border: `2px solid ${INK}`,
            boxSizing: "border-box",
          }}
        />
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        textAlign: "center",
        padding: "6px 4px",
        background: "rgba(29,36,51,0.06)",
        borderRadius: 10,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", color: "#6b7280" }}>
        {label}
      </div>
      <div
        style={{
          fontFamily: CONDENSED,
          fontWeight: 700,
          fontSize: 22,
          lineHeight: "26px",
          height: 26,
          color: INK,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {value || "–"}
      </div>
    </div>
  );
}

export interface CardViewProps {
  data: Partial<CardData>;
  /** Already resolved image URL or data URL */
  photoUrl?: string | null;
  /** The sheet export can switch the outer corners off, so the cut leaves no white corners */
  rounded?: boolean;
}

export default function CardView({ data: raw, photoUrl, rounded = true }: CardViewProps) {
  const d = normalizeCard(raw);
  const accent = d.accent || "#3b5bdb";
  // Space for the name is about 340 px; uppercase Barlow Condensed 800 averages roughly 0.47 em per glyph.
  const nameSize = Math.max(20, Math.min(50, 340 / (Math.max(1, d.name.length) * 0.47)));
  const badgeLetter = (d.subject.trim()[0] ?? "?").toUpperCase();

  const frame: CSSProperties = {
    width: CARD_W,
    height: CARD_H,
    borderRadius: rounded ? 36 : 0,
    background: `${SHINE}, ${HOLO_GRADIENT}`,
    padding: 22,
    boxSizing: "border-box",
    position: "relative",
    overflow: "hidden",
    fontFamily: BODY,
    color: INK,
    flexShrink: 0,
  };

  return (
    <div style={frame}>
      <div
        style={{
          background: PANEL,
          borderRadius: 16,
          padding: 18,
          boxSizing: "border-box",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          overflow: "hidden",
        }}
      >
        {/* header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "0.16em",
                color: accent,
                textTransform: "uppercase",
                height: 18,
                lineHeight: "18px",
                whiteSpace: "nowrap",
              }}
            >
              {d.title}
            </div>
            <div
              style={{
                fontFamily: CONDENSED,
                fontWeight: 800,
                fontSize: nameSize,
                lineHeight: "54px",
                height: 54,
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {d.name || "Name"}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 14, flexShrink: 0 }}>
            <div style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: 22, whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 14, letterSpacing: "0.12em", marginRight: 6, color: "#6b7280" }}>GEDULD</span>
              <span style={{ fontSize: 34, fontWeight: 800 }}>{d.geduld}</span>
            </div>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: accent,
                border: "3px solid #fff",
                boxShadow: `0 0 0 2px ${INK}`,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                fontFamily: CONDENSED,
                fontWeight: 800,
                fontSize: 26,
                lineHeight: "26px",
              }}
            >
              {badgeLetter}
            </div>
          </div>
        </div>

        {/* photo */}
        <div
          style={{
            width: PHOTO_W,
            height: PHOTO_H,
            flexShrink: 0,
            boxSizing: "border-box",
            border: `4px solid ${accent}`,
            borderRadius: 10,
            overflow: "hidden",
            background: "repeating-linear-gradient(45deg, #e6e0d0, #e6e0d0 14px, #ddd6c3 14px, #ddd6c3 28px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt=""
              width={PHOTO_W - 8}
              height={PHOTO_H - 8}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            <span style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: 28, letterSpacing: "0.2em", color: "#a39d8a" }}>
              FOTO
            </span>
          )}
        </div>

        {/* subject strip */}
        <div
          style={{
            height: 28,
            flexShrink: 0,
            borderRadius: 14,
            background: INK,
            color: "#fff",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 18,
            fontFamily: CONDENSED,
            fontWeight: 600,
            fontSize: 17,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          <span>Fach: {d.subject || "–"}</span>
          <span style={{ opacity: 0.5 }}>|</span>
          <span>Raum: {d.room || "–"}</span>
        </div>

        {/* attacks */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
          {d.attacks.map((a, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                minHeight: 86,
                borderTop: i === 0 ? "none" : "1px solid rgba(29,36,51,0.18)",
                paddingTop: i === 0 ? 0 : 6,
              }}
            >
              <Dots n={a.cost} color={accent} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: CONDENSED,
                    fontWeight: 800,
                    fontSize: 27,
                    lineHeight: "30px",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {a.name || "Attacke"}
                </div>
                <div style={{ fontSize: 16, lineHeight: "19px", maxHeight: 38, overflow: "hidden", color: "#3d4556" }}>
                  {a.description}
                </div>
              </div>
              <div
                style={{
                  fontFamily: CONDENSED,
                  fontWeight: 800,
                  fontSize: 42,
                  minWidth: 64,
                  textAlign: "right",
                  whiteSpace: "nowrap",
                }}
              >
                {a.damage}
              </div>
            </div>
          ))}
        </div>

        {/* weakness / resistance / retreat */}
        <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
          <Stat label="SCHWÄCHE" value={d.weakness} />
          <Stat label="RESISTENZ" value={d.resistance} />
          <Stat label="RÜCKZUG" value={d.retreat} />
        </div>

        {/* quote: the flexible spacer keeps the footer at the bottom; the box only shows with a quote */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: "0 14px",
            fontStyle: "italic",
            fontSize: 17,
            lineHeight: "21px",
            color: "#3d4556",
            overflow: "hidden",
            borderRadius: 10,
            background: d.quote ? "rgba(29,36,51,0.05)" : "transparent",
          }}
        >
          {d.quote ? `\u201E${d.quote}\u201C` : ""}
        </div>

        {/* footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.04em",
            color: "#6b7280",
            height: 16,
            lineHeight: "16px",
            flexShrink: 0,
          }}
        >
          <span>{d.illustrator ? `Illus. ${d.illustrator}` : ""}</span>
          <span>{d.cardType === "special" ? "SPECIAL" : ""}</span>
          <span style={{ color: INK, fontWeight: 700 }}>{d.cardNumber}</span>
        </div>
      </div>
    </div>
  );
}
