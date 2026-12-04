export type Role = "admin" | "editor" | "viewer";

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  role: Role;
  active: boolean;
  created_at: string;
}

export interface Attack {
  name: string;
  description: string;
  damage: string;
  /** 1 to 3 cost dots */
  cost: 1 | 2 | 3;
}

export interface CardData {
  cardType: "normal" | "special";
  name: string;
  title: string;
  /** "Geduld", the HP equivalent */
  geduld: number;
  subject: string;
  room: string;
  quote: string;
  attacks: [Attack, Attack];
  weakness: string;
  resistance: string;
  retreat: string;
  /** e.g. "001/030" */
  cardNumber: string;
  illustrator: string;
  accent: string;
  nameFontScalePercent: number;
  attack1FontScalePercent: number;
  attack2FontScalePercent: number;
  weaknessFontScalePercent: number;
  resistanceFontScalePercent: number;
  /** @deprecated Legacy global size, read only when normalizing older card data. */
  fontScalePercent?: number;
}

export interface CardRow {
  id: string;
  number: number;
  data: CardData;
  photo_path: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PackData {
  series: string;
  schoolName: string;
  cardCount: number;
  tagline: string;
  accent: string;
}

export interface PackRow {
  id: string;
  name: string;
  data: PackData;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrinterProfile {
  id: string;
  name: string;
  back_offset_x_mm: number;
  back_offset_y_mm: number;
  back_scale_percent: number;
  back_scale_y_percent: number;
  flip_edge: "long" | "short";
  gap_mm: number;
}

export interface CalculatorSettings {
  students: number;
  packsPerStudent: number;
  cardsPerPack: number;
  teachers: number;
  totalPacks: number;
  specialsPerTeacher: number;
  reservePercent: number;
  cardsPerSheet: number;
  pricePerPack: number;
  sheetCost: number;
  tonerPerSheet: number;
  foilPerSheet: number;
  bagPerPack: number;
  oneTimeCosts: number;
}

export interface SeriesSettings {
  total: number;
}
