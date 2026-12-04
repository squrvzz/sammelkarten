import { describe, expect, it } from "vitest";
import { containScale, getFittedOutputSize } from "./image";

describe("containScale", () => {
  it("fits landscape and portrait images without cropping", () => {
    expect(containScale(1600, 900, 440, 240)).toBeCloseTo(0.2667, 4);
    expect(containScale(900, 1600, 440, 240)).toBe(0.15);
  });

  describe("getFittedOutputSize", () => {
    it("preserves source aspect ratio without adding letterbox pixels", () => {
      expect(getFittedOutputSize(1600, 900)).toEqual({ width: 800, height: 450 });
      expect(getFittedOutputSize(900, 1600)).toEqual({ width: 450, height: 800 });
    });

    it("does not upscale images already below the maximum", () => {
      expect(getFittedOutputSize(320, 240)).toEqual({ width: 320, height: 240 });
    });
  });

  it("preserves the full image dimensions when fitting into the frame", () => {
    expect(containScale(300, 200, 440, 240)).toBeCloseTo(1.2);
  });
});
