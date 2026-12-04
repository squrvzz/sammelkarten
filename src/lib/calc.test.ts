import { describe, expect, it } from "vitest";
import { DEFAULT_CALCULATOR, defaultCard } from "./card";
import { buildPrintQueue, calculate } from "./calc";
import type { CardRow } from "./types";

const row = (id: string, number: number, cardType: "normal" | "special"): CardRow => ({
  id,
  number,
  data: { ...defaultCard(number), name: `Lehrer ${number}`, cardType },
  photo_path: null,
  created_by: null,
  created_at: "",
  updated_at: "",
});

describe("print quantity calculator", () => {
  it("calculates reserve, sheets, per-teacher counts and special probability", () => {
    const result = calculate(DEFAULT_CALCULATOR);
    expect(result.packs).toBe(300);
    expect(result.cards).toBe(900);
    expect(result.normalCardsPerTeacher).toBe(27.125);
    expect(result.specialsPerTeacher).toBe(1);
    expect(result.printCards).toBe(990);
    expect(result.specialPrintCards).toBe(36);
    expect(result.normalPrintCards).toBe(954);
    expect(result.sheets).toBe(110);
    expect(result.chanceAtLeastOneSpecial).toBeGreaterThan(0);
    expect(result.chanceAtLeastOneSpecial).toBeLessThan(1);
  });

  it("calculates total packs and card needs from students and packs per student", () => {
    const result = calculate({
      ...DEFAULT_CALCULATOR,
      students: 10,
      packsPerStudent: 2,
      cardsPerPack: 3,
      teachers: 5,
      specialsPerTeacher: 1,
      reservePercent: 0,
    });

    expect(result.packs).toBe(20);
    expect(result.cards).toBe(60);
    expect(result.cardsPerTeacher).toBe(12);
    expect(result.normalCardsPerTeacher).toBe(11);
    expect(result.specialsPerTeacher).toBe(1);
  });

  it("converts break-even packs to students using packs per student", () => {
    const result = calculate({
      ...DEFAULT_CALCULATOR,
      students: 10,
      packsPerStudent: 2,
      pricePerPack: 10,
      oneTimeCosts: 25,
    });

    expect(result.breakEvenPacks).not.toBeNull();
    expect(result.breakEvenStudents).toBe(Math.ceil(result.breakEvenPacks! / 2));
  });

  it("queues normal and special variants from the same card designs", () => {
    const result = calculate({
      ...DEFAULT_CALCULATOR,
      students: 1,
      packsPerStudent: 1,
      teachers: 1,
      cardsPerPack: 3,
      specialsPerTeacher: 1,
      reservePercent: 0,
    });
    const queue = buildPrintQueue([
      row("normal-1", 1, "normal"),
      row("normal-2", 2, "normal"),
      row("special-1", 3, "special"),
    ], result);
    expect(queue.entries).toEqual([
      { cardId: "normal-1", cardType: "normal" },
      { cardId: "normal-2", cardType: "normal" },
      { cardId: "normal-1", cardType: "special" },
    ]);
    expect(queue.cardIds).toHaveLength(3);
    expect(queue.missingSpecialCards).toBe(false);
    expect(buildPrintQueue([], result).missingNormalCards).toBe(true);
    expect(buildPrintQueue([], result).missingSpecialCards).toBe(true);
  });
});
