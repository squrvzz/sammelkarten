export const PRINT_LAYOUT = {
  pageWidthMm: 210,
  pageHeightMm: 297,
  cardWidthMm: 63,
  cardHeightMm: 88,
  columns: 3,
  rows: 3,
  defaultGapMm: 3,
  maxGapMm: 3,
  minPrinterMarginMm: 5,
  cropMarkLengthMm: 2,
  cropMarkInsetMm: 5,
  calibrationRulerStartMm: 80,
  calibrationRulerYmm: 175.5,
  calibrationRulerLengthMm: 50,
  calibrationVerticalRulerXmm: 165,
  calibrationVerticalRulerStartMm: 80,
} as const;

export type FlipEdge = "long" | "short";

export interface PrintPosition {
  row: number;
  column: number;
}

export interface PrintRect {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface BackTransform {
  scaleXPercent: number;
  scaleYPercent: number;
  offsetXmm: number;
  offsetYmm: number;
  flipEdge: FlipEdge;
}

export function transformBackPointMm(xMm: number, yMm: number, transform: BackTransform) {
  const scaleX = transform.scaleXPercent / 100;
  const scaleY = transform.scaleYPercent / 100;
  return {
    xMm: PRINT_LAYOUT.pageWidthMm / 2 + (xMm - PRINT_LAYOUT.pageWidthMm / 2) * scaleX
      + (transform.flipEdge === "long" ? -transform.offsetXmm : transform.offsetXmm),
    yMm: PRINT_LAYOUT.pageHeightMm / 2 + (yMm - PRINT_LAYOUT.pageHeightMm / 2) * scaleY
      + (transform.flipEdge === "short" ? -transform.offsetYmm : transform.offsetYmm),
  };
}

export function getPrintGrid(gapMm: number = PRINT_LAYOUT.defaultGapMm) {
  if (!Number.isFinite(gapMm) || gapMm < 0 || gapMm > PRINT_LAYOUT.maxGapMm) {
    throw new RangeError(`gapMm muss zwischen 0 und ${PRINT_LAYOUT.maxGapMm} mm liegen.`);
  }
  const { pageWidthMm, pageHeightMm, cardWidthMm, cardHeightMm, columns, rows } = PRINT_LAYOUT;
  const stepXmm = cardWidthMm + gapMm;
  const stepYmm = cardHeightMm + gapMm;
  const gridWidthMm = columns * cardWidthMm + (columns - 1) * gapMm;
  const gridHeightMm = rows * cardHeightMm + (rows - 1) * gapMm;

  return {
    gapMm,
    stepXmm,
    stepYmm,
    gridWidthMm,
    gridHeightMm,
    leftMarginMm: (pageWidthMm - gridWidthMm) / 2,
    topMarginMm: (pageHeightMm - gridHeightMm) / 2,
  };
}

export function getCardRect(row: number, column: number, gapMm: number = PRINT_LAYOUT.defaultGapMm): PrintRect {
  const grid = getPrintGrid(gapMm);
  return {
    xMm: grid.leftMarginMm + column * grid.stepXmm,
    yMm: grid.topMarginMm + row * grid.stepYmm,
    widthMm: PRINT_LAYOUT.cardWidthMm,
    heightMm: PRINT_LAYOUT.cardHeightMm,
  };
}

export function getBleedRect(row: number, column: number, gapMm: number = PRINT_LAYOUT.defaultGapMm): PrintRect {
  const card = getCardRect(row, column, gapMm);
  const bleedMm = gapMm / 2;
  return {
    xMm: card.xMm - bleedMm,
    yMm: card.yMm - bleedMm,
    widthMm: card.widthMm + 2 * bleedMm,
    heightMm: card.heightMm + 2 * bleedMm,
  };
}

export function mirrorPosition(position: PrintPosition, flipEdge: FlipEdge): PrintPosition {
  return flipEdge === "long"
    ? { row: position.row, column: PRINT_LAYOUT.columns - 1 - position.column }
    : { row: PRINT_LAYOUT.rows - 1 - position.row, column: position.column };
}

export function mirrorIndex(index: number, flipEdge: FlipEdge): number {
  const position = { row: Math.floor(index / PRINT_LAYOUT.columns), column: index % PRINT_LAYOUT.columns };
  const mirrored = mirrorPosition(position, flipEdge);
  return mirrored.row * PRINT_LAYOUT.columns + mirrored.column;
}

export function mirrorPagePointMm(xMm: number, yMm: number, flipEdge: FlipEdge) {
  return flipEdge === "long"
    ? { xMm: PRINT_LAYOUT.pageWidthMm - xMm, yMm }
    : { xMm, yMm: PRINT_LAYOUT.pageHeightMm - yMm };
}

export function transformBackCalibrationPointMm(xMm: number, yMm: number, transform: BackTransform) {
  const pagePoint = mirrorPagePointMm(xMm, yMm, transform.flipEdge);
  return transformBackPointMm(pagePoint.xMm, pagePoint.yMm, transform);
}

export interface CutMark {
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
}

/** Marks each trim corner outside the bleed while keeping every mark at least 5 mm from paper edges. */
export function getCutMarks(gapMm: number = PRINT_LAYOUT.defaultGapMm): CutMark[] {
  const marks: CutMark[] = [];
  const markLengthMm = PRINT_LAYOUT.cropMarkLengthMm;
  const markOffsetMm = Math.min(0.5, gapMm / 2);
  const edgeInsetMm = PRINT_LAYOUT.cropMarkInsetMm;

  for (let row = 0; row < PRINT_LAYOUT.rows; row++) {
    for (let column = 0; column < PRINT_LAYOUT.columns; column++) {
      const { xMm: cardXmm, yMm, widthMm, heightMm } = getCardRect(row, column, gapMm);
      for (const edgeX of [cardXmm, cardXmm + widthMm]) {
        const xMarkMm = edgeX + (edgeX === cardXmm ? -markOffsetMm : markOffsetMm);
        const yTopMm = yMm + edgeInsetMm;
        const yBottomMm = yMm + heightMm - edgeInsetMm - markLengthMm;
        marks.push({ x1Mm: xMarkMm, y1Mm: yTopMm, x2Mm: xMarkMm, y2Mm: yTopMm + markLengthMm });
        marks.push({ x1Mm: xMarkMm, y1Mm: yBottomMm, x2Mm: xMarkMm, y2Mm: yBottomMm + markLengthMm });
      }
      for (const edgeY of [yMm, yMm + heightMm]) {
        const yMarkMm = edgeY + (edgeY === yMm ? -markOffsetMm : markOffsetMm);
        const xLeftMm = cardXmm + edgeInsetMm;
        const xRightMm = cardXmm + widthMm - edgeInsetMm - markLengthMm;
        marks.push({ x1Mm: xLeftMm, y1Mm: yMarkMm, x2Mm: xLeftMm + markLengthMm, y2Mm: yMarkMm });
        marks.push({ x1Mm: xRightMm, y1Mm: yMarkMm, x2Mm: xRightMm + markLengthMm, y2Mm: yMarkMm });
      }
    }
  }
  return marks;
}
