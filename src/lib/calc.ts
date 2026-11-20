import type { CalculatorSettings } from "./types";

export interface CalcResult {
  packs: number;
  cards: number;
  sheets: number;
  totalCost: number;
  costPerCard: number;
  costPerPack: number;
  revenue: number;
  profit: number;
  /** smallest number of packs that covers all costs, null if never */
  breakEvenPacks: number | null;
  breakEvenStudents: number | null;
}

const nn = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function calculate(raw: CalculatorSettings): CalcResult {
  const s = {
    students: nn(raw.students),
    packsPerStudent: nn(raw.packsPerStudent),
    cardsPerPack: nn(raw.cardsPerPack),
    cardsPerSheet: Math.max(1, nn(raw.cardsPerSheet)),
    pricePerPack: nn(raw.pricePerPack),
    sheetCost: nn(raw.sheetCost),
    tonerPerSheet: nn(raw.tonerPerSheet),
    foilPerSheet: nn(raw.foilPerSheet),
    bagPerPack: nn(raw.bagPerPack),
    oneTimeCosts: nn(raw.oneTimeCosts),
  };
  const perSheet = s.sheetCost + s.tonerPerSheet + s.foilPerSheet;
  const sheetsFor = (packs: number) => Math.ceil((packs * s.cardsPerPack) / s.cardsPerSheet);
  const variable = (packs: number) => sheetsFor(packs) * perSheet + packs * s.bagPerPack;

  const packs = Math.round(s.students * s.packsPerStudent);
  const cards = packs * s.cardsPerPack;
  const totalCost = variable(packs) + s.oneTimeCosts;
  const revenue = packs * s.pricePerPack;

  // Break-even: least n with n * price >= oneTime + variable(n). Sheets are bought whole, so search exactly.
  let breakEvenPacks: number | null = null;
  const marginPerPack = s.pricePerPack - ((s.cardsPerPack / s.cardsPerSheet) * perSheet + s.bagPerPack);
  if (s.oneTimeCosts === 0) breakEvenPacks = 0;
  else if (marginPerPack > 0) {
    const start = Math.max(1, Math.floor(s.oneTimeCosts / marginPerPack) - 1);
    const limit = start + Math.ceil(perSheet / marginPerPack) + 50;
    for (let n = start; n <= limit; n++) {
      if (n * s.pricePerPack >= s.oneTimeCosts + variable(n)) {
        breakEvenPacks = n;
        break;
      }
    }
  }

  return {
    packs,
    cards,
    sheets: sheetsFor(packs),
    totalCost,
    costPerCard: cards > 0 ? totalCost / cards : 0,
    costPerPack: packs > 0 ? totalCost / packs : 0,
    revenue,
    profit: revenue - totalCost,
    breakEvenPacks,
    breakEvenStudents:
      breakEvenPacks === null ? null : s.packsPerStudent > 0 ? Math.ceil(breakEvenPacks / s.packsPerStudent) : null,
  };
}

const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
export const formatEur = (n: number) => eur.format(n);
export const formatEur4 = (n: number) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(n);
