import { describe, expect, it } from "vitest";
import { containScale } from "./image";

describe("containScale", () => {
  it("fits landscape and portrait images without cropping", () => {
    expect(containScale(1600, 900, 440, 240)).toBeCloseTo(0.2667, 4);
    expect(containScale(900, 1600, 440, 240)).toBe(0.15);
  });

  it("preserves the full image dimensions when fitting into the frame", () => {
    expect(containScale(300, 200, 440, 240)).toBeCloseTo(1.2);
  });
});
