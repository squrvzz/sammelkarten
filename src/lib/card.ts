import type { CardData, PackData, CalculatorSettings } from "./types";

export const CARD_W = 630;
export const CARD_H = 880;
/** 10 px = 1 mm */
export const PX_PER_MM = 10;

export const PACK_W = 700;
export const PACK_H = 1000;

/** Photo window inside the card. The cropper uses the same aspect ratio. */
export const PHOTO_W = 550;
export const PHOTO_H = 300;
export const PHOTO_MIN_PRINT_DPI = 300;
export const PHOTO_MIN_PRINT_WIDTH = Math.ceil((PHOTO_W / PX_PER_MM / 25.4) * PHOTO_MIN_PRINT_DPI);
export const PHOTO_MIN_PRINT_HEIGHT = Math.ceil((PHOTO_H / PX_PER_MM / 25.4) * PHOTO_MIN_PRINT_DPI);

export const DEFAULT_TOTAL = 30;

export function maxCardTextLength(baseLength: number, fontScalePercent: number): number {
  const scale = Math.max(70, Math.min(130, fontScalePercent));
  return Math.ceil((baseLength * 100) / scale);
}

export const emptyAttack = () => ({
  name: "",
  description: "",
  damage: "",
  cost: 1 as const,
});

export function defaultCard(number = 1, total = DEFAULT_TOTAL): CardData {
  return {
    cardType: "normal",
    name: "",
    title: "BASIS-LEHRER",
    geduld: 100,
    subject: "",
    room: "",
    quote: "",
    attacks: [emptyAttack(), emptyAttack()],
    weakness: "",
    resistance: "",
    retreat: "",
    cardNumber: formatCardNumber(number, total),
    illustrator: "",
    accent: "#3b5bdb",
    nameFontScalePercent: 100,
    attack1FontScalePercent: 100,
    attack2FontScalePercent: 100,
    weaknessFontScalePercent: 100,
    resistanceFontScalePercent: 100,
  };
}

export function defaultPack(): PackData {
  return {
    series: "Serie 1",
    schoolName: "Meine Schule",
    cardCount: 5,
    tagline: "Lehrerkarten",
    accent: "#3b5bdb",
  };
}

export const DEFAULT_CALCULATOR: CalculatorSettings = {
  students: 32,
  packsPerStudent: 9.375,
  cardsPerPack: 3,
  teachers: 32,
  totalPacks: 300,
  specialsPerTeacher: 1,
  reservePercent: 10,
  cardsPerSheet: 9,
  pricePerPack: 1.5,
  sheetCost: 0.35,
  tonerPerSheet: 0.12,
  foilPerSheet: 0.2,
  bagPerPack: 0.08,
  oneTimeCosts: 25,
};

export function formatCardNumber(n: number, total: number): string {
  const w = Math.max(3, String(total).length);
  return `${String(n).padStart(w, "0")}/${String(total).padStart(w, "0")}`;
}

/** Parses "001/030" (or just "1") and returns the leading number, else null. */
export function parseCardNumber(s: string): number | null {
  const m = /^\s*(\d{1,3})\s*(?:\/\s*\d{1,3})?\s*$/.exec(s);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n >= 1 && n <= 999 ? n : null;
}

/** Fills in missing fields so old or partial rows never crash the renderer. */
export function normalizeCard(d: Partial<CardData> | null | undefined): CardData {
  const base = defaultCard();
  const x = d ?? {};
  const attacks = [0, 1].map((i) => ({
    ...emptyAttack(),
    ...(x.attacks?.[i] ?? {}),
  })) as CardData["attacks"];
  const normalizeFontScale = (value: number | undefined) => Number.isFinite(value)
    ? Math.max(70, Math.min(130, value!))
    : Number.isFinite(x.fontScalePercent)
      ? Math.max(70, Math.min(130, x.fontScalePercent!))
      : 100;
  return {
    ...base,
    ...x,
    nameFontScalePercent: normalizeFontScale(x.nameFontScalePercent),
    attack1FontScalePercent: normalizeFontScale(x.attack1FontScalePercent),
    attack2FontScalePercent: normalizeFontScale(x.attack2FontScalePercent),
    weaknessFontScalePercent: normalizeFontScale(x.weaknessFontScalePercent),
    resistanceFontScalePercent: normalizeFontScale(x.resistanceFontScalePercent),
    attacks,
  };
}

export function clampCost(n: number): 1 | 2 | 3 {
  return (n <= 1 ? 1 : n >= 3 ? 3 : 2) as 1 | 2 | 3;
}

export const SUBJECT_SUGGESTIONS = [
  "Mathematik",
  "Deutsch",
  "Englisch",
  "Physik",
  "Chemie",
  "Biologie",
  "Geschichte",
  "Geographie",
  "Sport",
  "Kunst",
  "Musik",
  "Informatik",
  "Religion",
  "Ethik",
];
