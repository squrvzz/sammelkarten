import type { CSSProperties } from "react";
import CardBack from "@/components/CardBack";
import CardView from "@/components/CardView";
import { CARD_H, CARD_W } from "@/lib/card";
import { getBleedRect, getCardRect, getCutMarks, mirrorIndex, PRINT_LAYOUT, transformBackCalibrationPointMm, transformBackPointMm } from "@/lib/printLayout";
import type { PrintJob } from "@/lib/printJobs";

export default function PrintDocument({ job, fontFaces }: { job: PrintJob; fontFaces: string }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        ${fontFaces}
        @page { size: ${PRINT_LAYOUT.pageWidthMm}mm ${PRINT_LAYOUT.pageHeightMm}mm; margin: 0; }
        html, body { margin: 0 !important; padding: 0 !important; width: ${PRINT_LAYOUT.pageWidthMm}mm; background: #fff; }
        body { font-family: Barlow, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .print-document { width: ${PRINT_LAYOUT.pageWidthMm}mm; margin: 0; padding: 0; }
        .print-page { position: relative; width: ${PRINT_LAYOUT.pageWidthMm}mm; height: ${PRINT_LAYOUT.pageHeightMm}mm; overflow: hidden; break-after: page; page-break-after: always; }
        .print-page:last-child { break-after: auto; page-break-after: auto; }
        .print-art { position: absolute; overflow: hidden; }
        .print-design { position: absolute; left: 0; top: 0; width: ${CARD_W}px; height: ${CARD_H}px; transform-origin: top left; }
        .cut-mark { position: absolute; display: block; box-sizing: border-box; }
        .calibration-cross { position: absolute; width: 4mm; border-top: .25mm solid #111; }
        .calibration-cross-vertical { width: 0; height: 4mm; border-top: 0; border-left: .25mm solid #111; }
        .ruler-line { position: absolute; height: 0; border-top: .2mm solid #111; }
        .ruler-tick { position: absolute; width: 0; border-left: .2mm solid #111; }
        .ruler-label, .ruler-unit { position: absolute; transform: translateX(-50%); font: 7pt Barlow, Arial, sans-serif; }
        .calibration-label { position: absolute; z-index: 1; left: 8mm; top: 3mm; font: 9pt Barlow, Arial, sans-serif; color: #111; }
        .calibration-label strong { font-weight: 700; }
      ` }} />
      <main className="print-document">
        {job.pages.map((page, pageIndex) => {
          const back = page.side === "back";
          const scale = back && !page.calibration ? job.profile.back_scale_percent / 100 : 1;
          const placed = back
            ? page.cards.map((card, index) => ({ card, index: mirrorIndex(index, job.profile.flip_edge) }))
            : page.cards.map((card, index) => ({ card, index }));

          return (
            <section className="print-page" key={`${page.side}-${pageIndex}`}>
              {!page.calibration && placed.map(({ card, index }, cardIndex) => {
                const row = Math.floor(index / PRINT_LAYOUT.columns);
                const column = index % PRINT_LAYOUT.columns;
                const trim = getCardRect(row, column, job.profile.gap_mm);
                const bleed = getBleedRect(row, column, job.profile.gap_mm);
                const widthMm = bleed.widthMm * scale;
                const heightMm = bleed.heightMm * scale;
                const center = transformBackPointMm(
                  trim.xMm + trim.widthMm / 2,
                  trim.yMm + trim.heightMm / 2,
                  {
                    scalePercent: back ? job.profile.back_scale_percent : 100,
                    offsetXmm: back ? job.profile.back_offset_x_mm : 0,
                    offsetYmm: back ? job.profile.back_offset_y_mm : 0,
                    flipEdge: job.profile.flip_edge,
                  },
                );
                const leftMm = center.xMm - widthMm / 2;
                const topMm = center.yMm - heightMm / 2;
                const scaleX = widthMm * 96 / 25.4 / CARD_W;
                const scaleY = heightMm * 96 / 25.4 / CARD_H;
                const artStyle: CSSProperties = {
                  left: `${leftMm}mm`,
                  top: `${topMm}mm`,
                  width: `${widthMm}mm`,
                  height: `${heightMm}mm`,
                };
                const designStyle: CSSProperties = { transform: `scaleX(${scaleX}) scaleY(${scaleY})` };
                return (
                  <div className="print-art" style={artStyle} key={`${card.id}-${cardIndex}`}>
                    <div className="print-design" style={designStyle}>
                      {back
                        ? <CardBack data={job.pack} rounded={job.rounded} />
                        : <CardView data={card.data} photoUrl={card.photoUrl} rounded={job.rounded} />}
                    </div>
                  </div>
                );
              })}

              {job.cropMarks && !page.calibration && getCutMarks(job.profile.gap_mm).map((mark, markIndex) => {
                const vertical = mark.x1Mm === mark.x2Mm;
                const style: CSSProperties = vertical
                  ? {
                      left: `${mark.x1Mm}mm`,
                      top: `${mark.y1Mm}mm`,
                      height: `${Math.abs(mark.y2Mm - mark.y1Mm)}mm`,
                      borderLeft: ".15mm solid #111",
                    }
                  : {
                      left: `${mark.x1Mm}mm`,
                      top: `${mark.y1Mm}mm`,
                      width: `${Math.abs(mark.x2Mm - mark.x1Mm)}mm`,
                      borderTop: ".15mm solid #111",
                    };
                return <i className="cut-mark" style={style} key={`cut-${markIndex}`} />;
              })}

              {page.calibration && (
                <>
                  <div className="calibration-label">
                    <strong>{back ? "RÜCKSEITE – BLATT WENDEN" : "VORDERSEITE – ERSTE PDF-SEITE"}</strong>
                    {" · "}Seite {back ? "2" : "1"} von 2
                    {back && (
                      <>
                        {" · "}X {job.profile.back_offset_x_mm >= 0 ? "+" : ""}{job.profile.back_offset_x_mm} mm
                        {" · "}Y {job.profile.back_offset_y_mm >= 0 ? "+" : ""}{job.profile.back_offset_y_mm} mm
                        {" · "}{job.profile.back_scale_percent.toFixed(1)} %
                      </>
                    )}
                    {" · "}OBEN ↑
                  </div>
                  {Array.from({ length: PRINT_LAYOUT.rows * PRINT_LAYOUT.columns }, (_, index) => {
                    const rect = getCardRect(Math.floor(index / PRINT_LAYOUT.columns), index % PRINT_LAYOUT.columns, job.profile.gap_mm);
                    const xMm = rect.xMm + rect.widthMm / 2;
                    const yMm = rect.yMm + rect.heightMm / 2;
                    const transform = {
                      scalePercent: back ? job.profile.back_scale_percent : 100,
                      offsetXmm: back ? job.profile.back_offset_x_mm : 0,
                      offsetYmm: back ? job.profile.back_offset_y_mm : 0,
                      flipEdge: job.profile.flip_edge,
                    };
                    const center = back
                      ? transformBackCalibrationPointMm(xMm, yMm, transform)
                      : transformBackPointMm(xMm, yMm, transform);
                    const leftMm = center.xMm - 2 * transform.scalePercent / 100;
                    const topMm = center.yMm - 2 * transform.scalePercent / 100;
                    const markSizeMm = 4 * transform.scalePercent / 100;
                    return (
                      <span key={`cross-${index}`}>
                        <i className="calibration-cross" style={{ left: `${leftMm}mm`, top: `${center.yMm}mm`, width: `${markSizeMm}mm` }} />
                        <i className="calibration-cross calibration-cross-vertical" style={{ left: `${center.xMm}mm`, top: `${topMm}mm`, height: `${markSizeMm}mm` }} />
                      </span>
                    );
                  })}
                  {(() => {
                    const transform = {
                      scalePercent: back ? job.profile.back_scale_percent : 100,
                      offsetXmm: back ? job.profile.back_offset_x_mm : 0,
                      offsetYmm: back ? job.profile.back_offset_y_mm : 0,
                      flipEdge: job.profile.flip_edge,
                    };
                    const getRulerPoint = (xMm: number, yMm: number) => {
                      return back
                        ? transformBackCalibrationPointMm(xMm, yMm, transform)
                        : transformBackPointMm(xMm, yMm, transform);
                    };
                    const rulerStart = getRulerPoint(
                      PRINT_LAYOUT.calibrationRulerStartMm,
                      PRINT_LAYOUT.calibrationRulerYmm,
                    );
                    const rulerEnd = getRulerPoint(
                      PRINT_LAYOUT.calibrationRulerStartMm + PRINT_LAYOUT.calibrationRulerLengthMm,
                      PRINT_LAYOUT.calibrationRulerYmm,
                    );
                    return (
                      <>
                        <div className="ruler-line" style={{
                          left: `${Math.min(rulerStart.xMm, rulerEnd.xMm)}mm`,
                          top: `${rulerStart.yMm}mm`,
                          width: `${Math.abs(rulerEnd.xMm - rulerStart.xMm)}mm`,
                        }} />
                  {Array.from({ length: PRINT_LAYOUT.calibrationRulerLengthMm + 1 }, (_, index) => {
                    const heightMm = index % 10 === 0 ? 5 : index % 5 === 0 ? 3 : 1.5;
                    const tick = getRulerPoint(
                      PRINT_LAYOUT.calibrationRulerStartMm + index,
                      PRINT_LAYOUT.calibrationRulerYmm,
                    );
                    return (
                      <span key={`tick-${index}`}>
                        <i className="ruler-tick" style={{
                          left: `${tick.xMm}mm`,
                          top: `${tick.yMm - heightMm * transform.scalePercent / 100}mm`,
                          height: `${heightMm * transform.scalePercent / 100}mm`,
                        }} />
                        {index % 10 === 0 && <b className="ruler-label" style={{
                          left: `${tick.xMm}mm`,
                          top: `${tick.yMm + transform.scalePercent / 100}mm`,
                        }}>{index}</b>}
                      </span>
                    );
                  })}
                  <span className="ruler-unit" style={{
                    left: `${getRulerPoint(
                      PRINT_LAYOUT.calibrationRulerStartMm + PRINT_LAYOUT.calibrationRulerLengthMm + 2,
                      PRINT_LAYOUT.calibrationRulerYmm,
                    ).xMm}mm`,
                    top: `${rulerStart.yMm + transform.scalePercent / 100}mm`,
                  }}>mm</span>
                      </>
                    );
                  })()}
                </>
              )}
            </section>
          );
        })}
      </main>
    </>
  );
}
