import type { CalculatorSettings, CardRow } from "./types";

export interface CalcResult {
  packs: number;
  cards: number;
  sheets: number;
  teachers: number;
  normalCardsPerTeacher: number;
  specialsPerTeacher: number;
  printCards: number;
  normalPrintCards: number;
  specialPrintCards: number;
  chanceAtLeastOneSpecial: number;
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
    teachers: Math.max(1, Math.round(nn(raw.teachers))),
    totalPacks: Math.round(nn(raw.totalPacks)),
    cardsPerPack: nn(raw.cardsPerPack),
    specialsPerTeacher: Math.min(3, Math.max(1, Math.round(nn(raw.specialsPerTeacher)))),
    reservePercent: Math.min(100, nn(raw.reservePercent)),
    cardsPerSheet: Math.max(1, nn(raw.cardsPerSheet)),
    pricePerPack: nn(raw.pricePerPack),
    sheetCost: nn(raw.sheetCost),
    tonerPerSheet: nn(raw.tonerPerSheet),
    foilPerSheet: nn(raw.foilPerSheet),
    bagPerPack: nn(raw.bagPerPack),
    oneTimeCosts: nn(raw.oneTimeCosts),
  };
  const perSheet = s.sheetCost + s.tonerPerSheet + s.foilPerSheet;
  const sheetsFor = (packs: number) => {
    const cards = packs * s.cardsPerPack;
    return Math.ceil((cards + Math.ceil(cards * s.reservePercent / 100)) / s.cardsPerSheet);
  };
  const variable = (packs: number) => sheetsFor(packs) * perSheet + packs * s.bagPerPack;

  const packs = s.totalPacks;
  const cards = packs * s.cardsPerPack;
  const baseSpecialCards = Math.min(cards, s.teachers * s.specialsPerTeacher);
  const baseNormalCards = cards - baseSpecialCards;
  const reserveCards = Math.ceil(cards * s.reservePercent / 100);
  const specialPrintCards = Math.min(
    cards + reserveCards,
    baseSpecialCards + Math.ceil(baseSpecialCards * s.reservePercent / 100),
  );
  const printCards = cards + reserveCards;
  const normalPrintCards = printCards - specialPrintCards;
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

  const specialSampleSize = Math.min(Math.round(s.cardsPerPack), printCards);
  let noPrintedSpecialProbability = 1;
  for (let i = 0; i < specialSampleSize; i++) {
    noPrintedSpecialProbability *= (printCards - specialPrintCards - i) / (printCards - i);
  }

  return {
    packs,
    cards,
    sheets: Math.ceil(printCards / s.cardsPerSheet),
    teachers: s.teachers,
    normalCardsPerTeacher: baseNormalCards / s.teachers,
    specialsPerTeacher: s.specialsPerTeacher,
    printCards,
    normalPrintCards,
    specialPrintCards,
    chanceAtLeastOneSpecial: 1 - noPrintedSpecialProbability,
    totalCost,
    costPerCard: cards > 0 ? totalCost / cards : 0,
    costPerPack: packs > 0 ? totalCost / packs : 0,
    revenue,
    profit: revenue - totalCost,
    breakEvenPacks,
    breakEvenStudents:
      breakEvenPacks === null ? null : packs > 0 ? Math.ceil(breakEvenPacks / (packs / s.teachers)) : null,
  };
}

export interface PrintQueueRow {
  cardId: string;
  cardName: string;
  cardNumber: number;
  cardType: "normal" | "special";
  copies: number;
}

export function buildPrintQueue(cards: CardRow[], result: CalcResult) {
  const normalCards = cards.filter((card) => card.data.cardType !== "special");
  const specialCards = cards.filter((card) => card.data.cardType === "special");

  const distribute = (group: CardRow[], totalCopies: number, cardType: PrintQueueRow["cardType"]) => {
    if (!group.length || totalCopies <= 0) return [];
    const each = Math.floor(totalCopies / group.length);
    const remainder = totalCopies % group.length;
    return group.map((card, index) => ({
      cardId: card.id,
      cardName: card.data.name || `Karte ${card.number}`,
      cardNumber: card.number,
      cardType,
      copies: each + (index < remainder ? 1 : 0),
    })).filter((row) => row.copies > 0);
  };

  const rows = [
    ...distribute(normalCards, result.normalPrintCards, "normal"),
    ...distribute(specialCards, result.specialPrintCards, "special"),
  ];
  return {
    rows,
    cardIds: rows.flatMap((row) => Array.from({ length: row.copies }, () => row.cardId)),
    missingNormalCards: result.normalPrintCards > 0 && normalCards.length === 0,
    missingSpecialCards: result.specialPrintCards > 0 && specialCards.length === 0,
  };
}

const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
export const formatEur = (n: number) => eur.format(n);
export const formatEur4 = (n: number) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(n);
