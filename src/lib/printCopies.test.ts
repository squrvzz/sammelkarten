import { describe, expect, it } from "vitest";
import { expandPrintCopies } from "./printCopies";

describe("expandPrintCopies", () => {
  it("repeats cards in selection order without changing their identities", () => {
    const first = { id: "first" };
    const second = { id: "second" };

    expect(expandPrintCopies([first, second], [3, 2])).toEqual([
      first,
      first,
      first,
      second,
      second,
    ]);
  });

  it("prints one copy by default", () => {
    const card = { id: "card" };

    expect(expandPrintCopies([card], [])).toEqual([card]);
  });
});
