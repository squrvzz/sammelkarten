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

  it("distributes queued copies per card type and reports missing designs", () => {
    const result = calculate({ ...DEFAULT_CALCULATOR, teachers: 1, totalPacks: 1, cardsPerPack: 3, specialsPerTeacher: 1, reservePercent: 0 });
    const queue = buildPrintQueue([
      row("normal-1", 1, "normal"),
      row("normal-2", 2, "normal"),
      row("special-1", 3, "special"),
    ], result);
    expect(queue.rows.map(({ cardId, copies }) => [cardId, copies])).toEqual([
      ["normal-1", 1],
      ["normal-2", 1],
      ["special-1", 1],
    ]);
    expect(queue.cardIds).toHaveLength(3);
    expect(queue.missingSpecialCards).toBe(false);
    expect(buildPrintQueue([row("normal-1", 1, "normal")], result).missingSpecialCards).toBe(true);
  });
});
