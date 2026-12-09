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
  rounded?: boolean;       // abgerundete Ecken (Standard true); false = bis zum Rand, wie die Rückseite
};

const INK = "#10201e";
const MUTED = "#3b4a47";
const COND = "'Barlow Condensed', sans-serif";
const SPECIAL_GOLD = "#e6c46a";
const SPECIAL_IVORY = "#fff4d2";
const SPECIAL_INK = "#211a0b";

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
  const nameSize = Math.max(20, Math.min(50, (isSpecial ? 240 : 350) / (Math.max(1, p.name.length) * 0.47)));
  return (
    <div style={{ width: 630 * scale, height: 880 * scale }}>
      <div
        style={{
          width: 630, height: 880, boxSizing: "border-box", padding: 22, borderRadius: p.rounded === false ? 0 : 36,
          position: "relative", overflow: "hidden", transform: `scale(${scale})`,
          transformOrigin: "top left", fontFamily: "'Barlow', system-ui, sans-serif",
          background: isSpecial
            ? "linear-gradient(145deg, #fff1bd 0%, #a87920 9%, #f8e3a0 18%, #6c4a13 34%, #edcf75 50%, #805817 66%, #f8e6a9 82%, #795317 100%)"
            : "linear-gradient(135deg, #bcd0ff 0%, #f4b8e4 24%, #ffe7a0 48%, #aef0dc 72%, #bcd0ff 100%)",
          boxShadow: isSpecial ? "inset 0 0 0 2px rgba(255,244,210,.9), inset 0 0 0 7px rgba(60,39,7,.82)" : undefined,
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0,
            background: isSpecial
              ? "repeating-linear-gradient(125deg, transparent 0px, transparent 34px, rgba(255,255,255,.12) 36px, transparent 38px, transparent 58px)"
              : "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 22px, rgba(255,255,255,0.55) 30px, rgba(255,255,255,0) 40px)",
          }}
        />
        <div
          style={{
            position: "relative", height: "100%", boxSizing: "border-box", padding: 18,
            borderRadius: 16,
            border: isSpecial ? `2px solid ${SPECIAL_GOLD}` : undefined,
            textAlign: "left",
            background: isSpecial
              ? "linear-gradient(150deg, #302714 0%, #17150f 52%, #2a2111 100%)"
              : "#f6f1e4",
            display: "flex", flexDirection: "column", gap: 10,
            boxShadow: isSpecial ? "inset 0 0 0 1px rgba(255,244,210,.45)" : undefined,
          }}
        >
          {/* Kopf */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
              {isSpecial && (
                <div style={{
                  alignSelf: "flex-start", marginBottom: 4, padding: "4px 12px",
                  borderRadius: 4, border: `1px solid ${SPECIAL_GOLD}`,
                  background: "linear-gradient(110deg, #5b4317, #ddbd63 48%, #70521a)",
                  color: SPECIAL_INK, fontFamily: COND, fontWeight: 800, fontSize: fontSize(15),
                  letterSpacing: "0.2em",
                  boxShadow: "inset 0 1px rgba(255,255,255,.55), 0 2px 5px rgba(0,0,0,.35)",
                }}>
                  ✦ SPECIAL EDITION ✦
                </div>
              )}
              <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(20), letterSpacing: "0.14em", color: isSpecial ? SPECIAL_GOLD : MUTED }}>
                {p.role}
              </div>
              <div style={{
                fontFamily: COND, fontWeight: 800, fontSize: fontSize(nameSize, p.nameFontScalePercent), lineHeight: 1, color: isSpecial ? SPECIAL_IVORY : INK,
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              }}>
                {p.name}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(20), color: isSpecial ? SPECIAL_GOLD : MUTED }}>GEDULD</div>
                <div style={{ fontFamily: COND, fontWeight: 800, fontSize: fontSize(50), lineHeight: 1, color: isSpecial ? SPECIAL_IVORY : INK }}>
                  {p.patience}
                </div>
              </div>
              <div
                style={{
                  width: 48, height: 48, borderRadius: "50%", background: isSpecial ? `linear-gradient(145deg, #fff1bd, ${SPECIAL_GOLD} 48%, #9a7020)` : accent, color: isSpecial ? SPECIAL_INK : "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: COND, fontWeight: 800, fontSize: fontSize(30),
                  border: isSpecial ? "1px solid #fff1bd" : undefined,
                  boxShadow: isSpecial ? "0 0 0 3px rgba(230,196,106,.22), 0 3px 8px rgba(0,0,0,.45)" : undefined,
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
              ...(isSpecial ? {
                boxSizing: "border-box", padding: 14, borderRadius: 12,
                border: `1px solid ${SPECIAL_GOLD}`,
                background: "radial-gradient(ellipse at center, rgba(230,196,106,.2), rgba(230,196,106,.04) 58%, rgba(12,11,8,.35)), repeating-linear-gradient(135deg, rgba(255,255,255,.025) 0px, rgba(255,255,255,.025) 1px, transparent 1px, transparent 9px)",
                boxShadow: "inset 0 0 18px rgba(0,0,0,.4), 0 3px 10px rgba(0,0,0,.25)",
              } : {}),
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
                  border: isSpecial ? `6px solid ${SPECIAL_GOLD}` : "6px solid #dce5e7",
                  borderRadius: 10,
                  boxShadow: isSpecial ? "0 0 0 2px rgba(255,244,210,.55), 0 5px 16px rgba(0,0,0,.5)" : undefined,
                }}
              />
            ) : (
              <div
                style={{
                  width: "100%", height: "100%", borderRadius: 10,
                  background: isSpecial
                    ? "radial-gradient(circle at center, rgba(230,196,106,.2), transparent 58%), repeating-linear-gradient(135deg, #302714 0px, #302714 16px, #272114 16px, #272114 32px)"
                    : "repeating-linear-gradient(135deg, #cfe8e2 0px, #cfe8e2 16px, #bfe0d8 16px, #bfe0d8 32px)",
                }}
              />
            )}
          </div>

          {/* Info */}
          <div style={{
            background: isSpecial ? "linear-gradient(110deg, #4a3816, #71551d 50%, #3a2a12)" : "#e4dcc6",
            border: isSpecial ? `1px solid ${SPECIAL_GOLD}` : undefined,
            minWidth: 0, borderRadius: 6, padding: "8px 12px", textAlign: "center",
            overflowWrap: "anywhere", lineHeight: 1.15,
            fontWeight: 600, fontSize: fontSize(18), color: isSpecial ? SPECIAL_IVORY : "#2b3a37",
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontWeight: 600, fontSize: fontSize(16), color: isSpecial ? SPECIAL_IVORY : MUTED }}>
            <div>Illustration: {p.illustrator}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18l-6.5 4 1.7-7.4-5.7-5 7.5-.7z" fill={isSpecial ? SPECIAL_GOLD : accent} />
              </svg>
              <div style={{ color: isSpecial ? SPECIAL_GOLD : undefined }}>{p.number}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
