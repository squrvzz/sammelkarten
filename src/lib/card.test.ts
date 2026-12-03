import { describe, expect, it } from "vitest";
import { maxCardTextLength } from "./card";

describe("maxCardTextLength", () => {
  it("allows proportionally more characters at smaller font sizes", () => {
    expect(maxCardTextLength(40, 100)).toBe(40);
    expect(maxCardTextLength(40, 70)).toBe(58);
    expect(maxCardTextLength(24, 70)).toBe(35);
    expect(maxCardTextLength(16, 70)).toBe(23);
  });

  it("clamps sizes to the supported font range", () => {
    expect(maxCardTextLength(40, 0)).toBe(maxCardTextLength(40, 70));
    expect(maxCardTextLength(40, 200)).toBe(maxCardTextLength(40, 130));
  });
});
