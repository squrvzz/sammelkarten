import { describe, expect, it } from "vitest";
import {
  getCardRect,
  getCutMarks,
  getPrintGrid,
  mirrorIndex,
  mirrorPagePointMm,
  mirrorPosition,
  PRINT_LAYOUT,
  transformBackCalibrationPointMm,
  transformBackPointMm,
  type FlipEdge,
} from "./printLayout";

describe("print layout geometry", () => {
  it.each(["long", "short"] as const satisfies readonly FlipEdge[])(
    "applies scale across the full sheet and offsets in the viewed direction for %s-edge flip",
    (flipEdge) => {
      const base = transformBackPointMm(39, 58, {
        scaleXPercent: 100,
        scaleYPercent: 100,
        offsetXmm: 0,
        offsetYmm: 0,
        flipEdge,
      });
      const point = transformBackPointMm(39, 58, {
        scaleXPercent: 101,
        scaleYPercent: 101,
        offsetXmm: 1.2,
        offsetYmm: -0.8,
        flipEdge,
      });

      expect(point.xMm).toBeCloseTo(
        105 + (39 - 105) * 1.01 + (flipEdge === "long" ? -1.2 : 1.2),
      );
      expect(point.yMm).toBeCloseTo(
        148.5 + (58 - 148.5) * 1.01 + (flipEdge === "short" ? 0.8 : -0.8),
      );
      expect(point.xMm - transformBackPointMm(39, 58, {
        scaleXPercent: 101, scaleYPercent: 101, offsetXmm: 0, offsetYmm: -0.8, flipEdge,
      }).xMm).toBeCloseTo(flipEdge === "long" ? -1.2 : 1.2);
      expect(point.yMm - transformBackPointMm(39, 58, {
        scaleXPercent: 101, scaleYPercent: 101, offsetXmm: 1.2, offsetYmm: 0, flipEdge,
      }).yMm).toBeCloseTo(flipEdge === "short" ? 0.8 : -0.8);
      expect(base.xMm).not.toBe(point.xMm);
      expect(base.yMm).not.toBe(point.yMm);
    },
  );

  it("moves outer calibration marks when back scale changes", () => {
    const point = transformBackPointMm(39, 58, {
      scaleXPercent: 101,
      scaleYPercent: 101,
      offsetXmm: 0,
      offsetYmm: 0,
      flipEdge: "long",
    });

    expect(point.xMm).not.toBe(39);
    expect(point.yMm).not.toBe(58);
  });

  it("scales horizontal and vertical axes independently", () => {
    const point = transformBackPointMm(39, 58, {
      scaleXPercent: 100,
      scaleYPercent: 99,
      offsetXmm: 0,
      offsetYmm: 0,
      flipEdge: "long",
    });

    expect(point.xMm).toBe(39);
    expect(point.yMm).toBeCloseTo(148.5 + (58 - 148.5) * 0.99);
  });

  it.each(["long", "short"] as const satisfies readonly FlipEdge[])(
    "keeps the calibration rulers aligned with their independent %s-edge scales",
    (edge) => {
      const transform = {
        scaleXPercent: 99.5,
        scaleYPercent: 100.7,
        offsetXmm: 0.9,
        offsetYmm: -1.3,
        flipEdge: edge,
      };
      const viewed = (xMm: number, yMm: number) => {
        const back = transformBackCalibrationPointMm(xMm, yMm, transform);
        return mirrorPagePointMm(back.xMm, back.yMm, edge);
      };
      const horizontalStart = viewed(80, 175.5);
      const horizontalEnd = viewed(130, 175.5);
      const verticalStart = viewed(165, 80);
      const verticalEnd = viewed(165, 130);

      expect(Math.abs(horizontalEnd.xMm - horizontalStart.xMm)).toBeCloseTo(50 * 0.995);
      expect(Math.abs(verticalEnd.yMm - verticalStart.yMm)).toBeCloseTo(50 * 1.007);
    },
  );

  it("centers a 3x3 grid with 3 mm gaps on A4", () => {
    const grid = getPrintGrid();
    expect(grid.leftMarginMm).toBe(7.5);
    expect(grid.topMarginMm).toBe(13.5);
    expect(getCardRect(2, 2)).toEqual({
      xMm: 139.5,
      yMm: 195.5,
      widthMm: PRINT_LAYOUT.cardWidthMm,
      heightMm: PRINT_LAYOUT.cardHeightMm,
    });
  });

  it("keeps all crop marks at least 5 mm from each paper edge", () => {
    for (const mark of getCutMarks()) {
      expect(Math.min(mark.x1Mm, mark.x2Mm)).toBeGreaterThanOrEqual(PRINT_LAYOUT.minPrinterMarginMm);
      expect(Math.min(mark.y1Mm, mark.y2Mm)).toBeGreaterThanOrEqual(PRINT_LAYOUT.minPrinterMarginMm);
      expect(PRINT_LAYOUT.pageWidthMm - Math.max(mark.x1Mm, mark.x2Mm)).toBeGreaterThanOrEqual(PRINT_LAYOUT.minPrinterMarginMm);
      expect(PRINT_LAYOUT.pageHeightMm - Math.max(mark.y1Mm, mark.y2Mm)).toBeGreaterThanOrEqual(PRINT_LAYOUT.minPrinterMarginMm);
    }
  });

  it.each(["long", "short"] as const satisfies readonly FlipEdge[])(
    "places every back behind the matching front for a %s-edge flip",
    (edge) => {
      for (let frontIndex = 0; frontIndex < 9; frontIndex++) {
        const backIndex = mirrorIndex(frontIndex, edge);
        expect(mirrorIndex(backIndex, edge)).toBe(frontIndex);
        expect(backIndex).toBe(
          edge === "long"
            ? Math.floor(frontIndex / 3) * 3 + (2 - (frontIndex % 3))
            : (2 - Math.floor(frontIndex / 3)) * 3 + (frontIndex % 3),
        );
        const front = getCardRect(Math.floor(frontIndex / 3), frontIndex % 3);
        const backPosition = mirrorPosition({
          row: Math.floor(frontIndex / 3),
          column: frontIndex % 3,
        }, edge);
        const back = getCardRect(backPosition.row, backPosition.column);
        const projectedX = edge === "long" ? PRINT_LAYOUT.pageWidthMm - back.xMm - back.widthMm : back.xMm;
        const projectedY = edge === "short" ? PRINT_LAYOUT.pageHeightMm - back.yMm - back.heightMm : back.yMm;
        expect(Math.abs(projectedX - front.xMm)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(projectedY - front.yMm)).toBeLessThanOrEqual(0.5);
      }
    },
  );

  it.each(["long", "short"] as const satisfies readonly FlipEdge[])(
    "aligns all nine calibration crosses after a %s-edge duplex flip",
    (edge) => {
      for (let index = 0; index < 9; index++) {
        const rect = getCardRect(Math.floor(index / 3), index % 3);
        const front = {
          xMm: rect.xMm + rect.widthMm / 2,
          yMm: rect.yMm + rect.heightMm / 2,
        };
        const backPage = transformBackCalibrationPointMm(front.xMm, front.yMm, {
          scaleXPercent: 100,
          scaleYPercent: 99,
          offsetXmm: 0.9,
          offsetYmm: -0.9,
          flipEdge: edge,
        });
        const flippedBack = mirrorPagePointMm(backPage.xMm, backPage.yMm, edge);

        expect(flippedBack.xMm).toBeCloseTo(front.xMm + 0.9);
        expect(flippedBack.yMm).toBeCloseTo(148.5 + (front.yMm - 148.5) * 0.99 - 0.9);
      }
    },
  );
});
