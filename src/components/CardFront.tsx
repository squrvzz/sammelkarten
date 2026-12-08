// Lehrerkarte, Vorderseite. 63 x 88 mm, Layout in 630 x 880 Einheiten, skaliert per CSS.
// Schriften: Barlow Condensed (600,700,800) und Barlow (500,600), z. B. via next/font/google.
import type { CSSProperties } from "react";

export type Attack = { name: string; damage: number };
export type Stat = { label: string; value: string };

export type CardProps = {
  cardType?: "normal" | "special";
  role: string;            // z. B. "BASIS-LEHRER"
  name: string;            // z. B. "Frau Mustermann"
  patience: number;        // Geduld
  photoUrl?: string;       // Foto oder Zeichnung
  info: string;            // z. B. "Mathematik · Raum 204 · „Das hatten wir schon.“"
  defense: [Stat, Stat];   // z. B. [{label:"Schwäche: Handy", value:"×2"}, ...]
  attacks: [Attack, Attack];
  illustrator: string;
  number: string;          // z. B. "001/030"
  accent?: string;         // Farbe für Offensiv und Σ
  nameFontScalePercent?: number;
  attackFontScalePercents?: [number, number];
  defenseFontScalePercents?: [number, number];
  widthPx?: number;        // Anzeigebreite, Höhe folgt (Standard 630)
};

const INK = "#10201e";
const MUTED = "#3b4a47";
const COND = "'Barlow Condensed', sans-serif";

const box = (bg: string): CSSProperties => ({
  height: 74, boxSizing: "border-box", padding: "8px 14px 6px", borderRadius: 10,
  background: bg, display: "flex", flexDirection: "column",
  justifyContent: "space-between", color: "#fff",
});
export function CardFront(p: CardProps) {
  const isSpecial = p.cardType === "special";
  const accent = isSpecial ? "#b77908" : p.accent ?? "#0f766e";
  const scale = (p.widthPx ?? 630) / 630;
  const fontSize = (size: number, scalePercent = 100) =>
    Math.round(size * Math.max(70, Math.min(130, scalePercent))) / 100;
  const attackFontScale = (index: number) => p.attackFontScalePercents?.[index] ?? 100;
  const defenseFontScale = (index: number) => p.defenseFontScalePercents?.[index] ?? 100;
  const defenseValueFontSize = (index: number, value: string) =>
    Math.max(18, Math.round(Math.min(fontSize(42, defenseFontScale(index)), 500 / Math.max(1, value.length)) * 10) / 10);
  const num: CSSProperties = {
    alignSelf: "flex-end", fontFamily: COND, fontWeight: 800, fontSize: fontSize(42), lineHeight: 0.9,
  };
  const head: CSSProperties = {
    fontFamily: COND, fontWeight: 700, fontSize: fontSize(16), letterSpacing: "0.18em",
    color: MUTED, marginBottom: 6,
  };
  const nameSize = Math.max(20, Math.min(50, 350 / (Math.max(1, p.name.length) * 0.47)));
  return (
    <div style={{ width: 630 * scale, height: 880 * scale }}>
      <div
        style={{
          width: 630, height: 880, boxSizing: "border-box", padding: 22, borderRadius: 36,
          position: "relative", overflow: "hidden", transform: `scale(${scale})`,
          transformOrigin: "top left", fontFamily: "'Barlow', system-ui, sans-serif",
          background: isSpecial
            ? "linear-gradient(135deg, #7a4b08 0%, #f7d978 12%, #fff2bd 24%, #c78b19 38%, #fff4c4 50%, #b8790b 66%, #f8df88 82%, #704308 100%)"
            : "linear-gradient(135deg, #bcd0ff 0%, #f4b8e4 24%, #ffe7a0 48%, #aef0dc 72%, #bcd0ff 100%)",
          boxShadow: isSpecial ? "0 0 20px rgba(181, 125, 19, .65), inset 0 0 0 3px #fff0b0" : undefined,
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0,
            background: isSpecial
              ? "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 18px, rgba(255,255,255,.62) 26px, rgba(255,255,255,0) 36px)"
              : "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 22px, rgba(255,255,255,0.55) 30px, rgba(255,255,255,0) 40px)",
          }}
        />
        <div
          style={{
            position: "relative", height: "100%", boxSizing: "border-box", padding: 18,
            borderRadius: 16,
            border: isSpecial ? "3px solid #d5a63d" : undefined,
            background: isSpecial
              ? "linear-gradient(145deg, #fff8df 0%, #f5e5ad 22%, #fff9e7 48%, #ead28d 72%, #fff3cb 100%)"
              : "#f6f1e4",
            display: "flex", flexDirection: "column", gap: 10,
            boxShadow: isSpecial ? "inset 0 0 0 2px rgba(255,255,255,.8)" : undefined,
          }}
        >
          {/* Kopf */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
              {isSpecial && (
                <div style={{
                  alignSelf: "flex-start", marginBottom: 3, padding: "2px 10px",
                  borderRadius: 999, border: "1px solid #b77908",
                  background: "linear-gradient(90deg, #93600c, #f8dc7d, #a56a08)",
                  color: "#fff9e4", fontFamily: COND, fontWeight: 800, fontSize: fontSize(15),
                  letterSpacing: "0.2em", textShadow: "0 1px 2px rgba(72,43,0,.7)",
                }}>
                  ✦ SPECIAL ✦
                </div>
              )}
              <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(20), letterSpacing: "0.14em", color: isSpecial ? "#79520b" : MUTED }}>
                {p.role}
              </div>
              <div style={{
                fontFamily: COND, fontWeight: 800, fontSize: fontSize(nameSize, p.nameFontScalePercent), lineHeight: 1, color: isSpecial ? "#4c3207" : INK,
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              }}>
                {p.name}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(20), color: isSpecial ? "#79520b" : MUTED }}>GEDULD</div>
                <div style={{ fontFamily: COND, fontWeight: 800, fontSize: fontSize(50), lineHeight: 1, color: isSpecial ? "#4c3207" : INK }}>
                  {p.patience}
                </div>
              </div>
              <div
                style={{
                  width: 48, height: 48, borderRadius: "50%", background: accent, color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: COND, fontWeight: 800, fontSize: fontSize(30),
                  boxShadow: isSpecial ? "0 0 0 3px #fff1bd, 0 0 12px rgba(137,88,5,.65)" : undefined,
                }}
              >
                Σ
              </div>
            </div>
          </div>

          {/* Foto */}
          <div
            style={{
              flex: 1, minHeight: 240, minWidth: 0, display: "flex",
              alignItems: "center", justifyContent: "center",
            }}
          >
            {p.photoUrl ? (
              <img
                src={p.photoUrl}
                alt=""
                style={{
                  display: "block", width: "auto", height: "auto",
                  maxWidth: "100%", maxHeight: "100%", boxSizing: "border-box",
                  objectFit: "contain",
                  border: isSpecial ? "6px solid #c49327" : "6px solid #dce5e7",
                  borderRadius: 10,
                  boxShadow: isSpecial ? "0 0 0 2px #fff1bd, 0 4px 12px rgba(91,58,4,.28)" : undefined,
                }}
              />
            ) : (
              <div
                style={{
                  width: "100%", height: "100%", borderRadius: 10,
                  background: "repeating-linear-gradient(135deg, #cfe8e2 0px, #cfe8e2 16px, #bfe0d8 16px, #bfe0d8 32px)",
                }}
              />
            )}
          </div>

          {/* Info */}
          <div style={{
            background: isSpecial ? "linear-gradient(90deg, #e5c76d, #fff2bd, #dfbc56)" : "#e4dcc6",
            minWidth: 0, borderRadius: 6, padding: "6px 12px", textAlign: "center",
            overflowWrap: "anywhere", lineHeight: 1.15,
            fontWeight: 600, fontSize: fontSize(18), color: isSpecial ? "#573b08" : "#2b3a37",
          }}>
            {p.info}
          </div>

          {/* Defensiv / Offensiv */}
          {!isSpecial && <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
            <div>
              <div style={head}>DEFENSIV</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {p.defense.map((d, index) => (
                  <div key={d.label} style={box(INK)}>
                    <div style={{ fontWeight: 600, fontSize: fontSize(18, defenseFontScale(index)), lineHeight: 1 }}>{d.label}</div>
                    <div style={{
                      ...num,
                      minWidth: 0,
                      maxWidth: "100%",
                      fontSize: defenseValueFontSize(index, d.value),
                      lineHeight: 0.8,
                      maxHeight: "1.6em",
                      overflowWrap: "anywhere",
                      textAlign: "right",
                    }}>
                      {d.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div style={{ ...head, textAlign: "right" }}>OFFENSIV</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[p.attacks[0], p.attacks[1]].map((a, index) => (
                  <div key={a.name} style={box(accent)}>
                    <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(24, attackFontScale(index)), lineHeight: 1 }}>{a.name}</div>
                    <div style={{ ...num, fontSize: fontSize(42, attackFontScale(index)) }}>{a.damage}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>}

          {/* Fuß */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontWeight: 600, fontSize: fontSize(16), color: isSpecial ? "#79520b" : MUTED }}>
            <div>Illustration: {p.illustrator}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18l-6.5 4 1.7-7.4-5.7-5 7.5-.7z" fill={accent} />
              </svg>
              <div>{p.number}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
