// Lehrerkarte, Vorderseite. 63 x 88 mm, Layout in 630 x 880 Einheiten, skaliert per CSS.
// Schriften: Barlow Condensed (600,700,800) und Barlow (500,600), z. B. via next/font/google.
import type { CSSProperties } from "react";

export type Attack = { name: string; damage: number };
export type Stat = { label: string; value: string };

export type CardProps = {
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
  height: 74, boxSizing: "border-box", padding: "10px 14px 8px", borderRadius: 10,
  background: bg, display: "flex", flexDirection: "column",
  justifyContent: "space-between", color: "#fff",
});
export function CardFront(p: CardProps) {
  const accent = p.accent ?? "#0f766e";
  const scale = (p.widthPx ?? 630) / 630;
  const fontSize = (size: number, scalePercent = 100) =>
    Math.round(size * Math.max(70, Math.min(130, scalePercent))) / 100;
  const attackFontScale = (index: number) => p.attackFontScalePercents?.[index] ?? 100;
  const defenseFontScale = (index: number) => p.defenseFontScalePercents?.[index] ?? 100;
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
          background:
            "linear-gradient(135deg, #bcd0ff 0%, #f4b8e4 24%, #ffe7a0 48%, #aef0dc 72%, #bcd0ff 100%)",
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0,
            background:
              "repeating-linear-gradient(115deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 22px, rgba(255,255,255,0.55) 30px, rgba(255,255,255,0) 40px)",
          }}
        />
        <div
          style={{
            position: "relative", height: "100%", boxSizing: "border-box", padding: 18,
            borderRadius: 16, background: "#f6f1e4", display: "flex",
            flexDirection: "column", gap: 10,
          }}
        >
          {/* Kopf */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
              <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(20), letterSpacing: "0.14em", color: MUTED }}>
                {p.role}
              </div>
              <div style={{
                fontFamily: COND, fontWeight: 800, fontSize: fontSize(nameSize, p.nameFontScalePercent), lineHeight: 1, color: INK,
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              }}>
                {p.name}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                <div style={{ fontFamily: COND, fontWeight: 700, fontSize: fontSize(20), color: MUTED }}>GEDULD</div>
                <div style={{ fontFamily: COND, fontWeight: 800, fontSize: fontSize(50), lineHeight: 1, color: INK }}>
                  {p.patience}
                </div>
              </div>
              <div
                style={{
                  width: 48, height: 48, borderRadius: "50%", background: accent, color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: COND, fontWeight: 800, fontSize: fontSize(30),
                }}
              >
                Σ
              </div>
            </div>
          </div>

          {/* Foto */}
          <div
            style={{
              flex: 1, minHeight: 240, padding: 6, borderRadius: 10, display: "flex",
              background:
                "linear-gradient(135deg, #e8eef0 0%, #9fb1b6 30%, #f4f7f8 50%, #8da0a6 70%, #e8eef0 100%)",
            }}
          >
            <div
              style={{
                position: "relative", flex: 1, minWidth: 0, borderRadius: 5,
                overflow: "hidden",
                background: p.photoUrl
                  ? "#9fb1b6"
                  : "repeating-linear-gradient(135deg, #cfe8e2 0px, #cfe8e2 16px, #bfe0d8 16px, #bfe0d8 32px)",
              }}
            >
              {p.photoUrl && (
                <>
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute", inset: -12,
                      background: `url(${p.photoUrl}) center/cover no-repeat`,
                      filter: "blur(12px)", transform: "scale(1.05)", opacity: 0.7,
                    }}
                  />
                  <img
                    src={p.photoUrl}
                    alt=""
                    style={{ position: "relative", width: "100%", height: "100%", objectFit: "contain" }}
                  />
                </>
              )}
            </div>
          </div>

          {/* Info */}
          <div style={{ background: "#e4dcc6", borderRadius: 6, padding: "6px 12px", textAlign: "center", fontWeight: 600, fontSize: fontSize(18), color: "#2b3a37" }}>
            {p.info}
          </div>

          {/* Defensiv / Offensiv */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
            <div>
              <div style={head}>DEFENSIV</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {p.defense.map((d, index) => (
                  <div key={d.label} style={box(INK)}>
                    <div style={{ fontWeight: 600, fontSize: fontSize(18, defenseFontScale(index)), lineHeight: 1 }}>{d.label}</div>
                    <div style={{ ...num, fontSize: fontSize(42, defenseFontScale(index)) }}>{d.value}</div>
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
          </div>

          {/* Fuß */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontWeight: 600, fontSize: fontSize(16), color: MUTED }}>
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
