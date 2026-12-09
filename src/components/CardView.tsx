import { CardFront } from "./CardFront";
import type { CardData } from "../lib/types";
import { normalizeCard } from "../lib/card";

export const HOLO_GRADIENT =
  "linear-gradient(135deg, #bcd0ff, #f4b8e4, #ffe7a0, #aef0dc, #bcd0ff)";

export interface CardViewProps {
  data: Partial<CardData>;
  /** Already resolved image URL or data URL */
  photoUrl?: string | null;
  /** false = eckig bis zum Rand (muss zur Rückseite passen). */
  rounded?: boolean;
}

export default function CardView({ data: raw, photoUrl, rounded = true }: CardViewProps) {
  const data = normalizeCard(raw);
  const info = [data.subject, data.room, data.quote ? `„${data.quote}“` : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <CardFront
      cardType={data.cardType}
      rounded={rounded}
      role={data.title}
      name={data.name || "Name"}
      patience={data.geduld}
      photoUrl={photoUrl ?? undefined}
      info={info}
      defense={[
        { label: "Schwäche", value: data.weakness || "–" },
        { label: "Resistenz", value: data.resistance || "–" },
      ]}
      attacks={[
        {
          name: data.attacks[0].name || "Attacke",
          damage: Number.parseInt(data.attacks[0].damage, 10) || 0,
        },
        {
          name: data.attacks[1].name || "Attacke",
          damage: Number.parseInt(data.attacks[1].damage, 10) || 0,
        },
      ]}
      illustrator={data.illustrator}
      number={data.cardNumber}
      accent={data.accent || "#3b5bdb"}
      nameFontScalePercent={data.nameFontScalePercent}
      attackFontScalePercents={[data.attack1FontScalePercent, data.attack2FontScalePercent]}
      defenseFontScalePercents={[data.weaknessFontScalePercent, data.resistanceFontScalePercent]}
    />
  );
}
