import type { CSSProperties } from "react";
import CardBack from "@/components/CardBack";
import CardView from "@/components/CardView";
import { CARD_H, CARD_W } from "@/lib/card";
import { getBleedRect, getCardRect, getCutMarks, mirrorIndex, PRINT_LAYOUT, transformBackCalibrationPointMm, transformBackPointMm } from "@/lib/printLayout";
import type { PrintJob } from "@/lib/printJobs";

function CalibrationRuler({ vertical, back, profile }: {
  vertical: boolean;
  back: boolean;
  profile: PrintJob["profile"];
}) {
  const scaleXPercent = back ? profile.back_scale_percent : 100;
  const scaleYPercent = back ? profile.back_scale_y_percent : 100;
  const scaleX = scaleXPercent / 100;
  const scaleY = scaleYPercent / 100;
  const transform = {
    scaleXPercent,
    scaleYPercent,
    offsetXmm: back ? profile.back_offset_x_mm : 0,
    offsetYmm: back ? profile.back_offset_y_mm : 0,
    flipEdge: profile.flip_edge,
  };
  const pointAt = (index: number) => {
    const xMm = vertical ? PRINT_LAYOUT.calibrationVerticalRulerXmm : PRINT_LAYOUT.calibrationRulerStartMm + index;
    const yMm = vertical ? PRINT_LAYOUT.calibrationVerticalRulerStartMm + index : PRINT_LAYOUT.calibrationRulerYmm;
    return back
      ? transformBackCalibrationPointMm(xMm, yMm, transform)
      : transformBackPointMm(xMm, yMm, transform);
  };
  const start = pointAt(0);
  const end = pointAt(PRINT_LAYOUT.calibrationRulerLengthMm);

  return (
    <>
      <i
        className={`ruler-line${vertical ? " ruler-line-vertical" : ""}`}
        style={vertical
          ? {
              left: `${start.xMm}mm`,
              top: `${Math.min(start.yMm, end.yMm)}mm`,
              height: `${Math.abs(end.yMm - start.yMm)}mm`,
            }
          : {
              left: `${Math.min(start.xMm, end.xMm)}mm`,
              top: `${start.yMm}mm`,
              width: `${Math.abs(end.xMm - start.xMm)}mm`,
            }}
      />
      {Array.from({ length: PRINT_LAYOUT.calibrationRulerLengthMm + 1 }, (_, index) => {
        const tickLength = index % 10 === 0 ? 5 : index % 5 === 0 ? 3 : 1.5;
        const point = pointAt(index);
        if (vertical) {
          const widthMm = tickLength * scaleX;
          return (
            <span key={`tick-${index}`}>
              <i
                className="ruler-tick-horizontal"
                style={{
                  left: `${point.xMm - widthMm}mm`,
                  top: `${point.yMm}mm`,
                  width: `${widthMm}mm`,
                }}
              />
              {index % 10 === 0 && (
                <b
                  className="ruler-label ruler-label-vertical"
                  style={{ left: `${point.xMm - widthMm - scaleX}mm`, top: `${point.yMm}mm` }}
                >
                  {index}
                </b>
              )}
            </span>
          );
        }
        const heightMm = tickLength * scaleY;
        return (
          <span key={`tick-${index}`}>
            <i
              className="ruler-tick"
              style={{
                left: `${point.xMm}mm`,
                top: `${point.yMm - heightMm}mm`,
                height: `${heightMm}mm`,
              }}
            />
            {index % 10 === 0 && (
              <b className="ruler-label" style={{ left: `${point.xMm}mm`, top: `${point.yMm + scaleY}mm` }}>
                {index}
              </b>
            )}
          </span>
        );
      })}
      <b
        className={`ruler-unit${vertical ? " ruler-label-vertical" : ""}`}
        style={vertical
          ? { left: `${end.xMm + 2 * scaleX}mm`, top: `${end.yMm}mm`, transform: "translateY(-50%)" }
          : { left: `${end.xMm + 2 * scaleX}mm`, top: `${end.yMm + scaleY}mm` }}
      >
        mm
      </b>
    </>
  );
}

export default function PrintDocument({ job, fontFaces }: { job: PrintJob; fontFaces: string }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        ${fontFaces}
        @page { size: ${PRINT_LAYOUT.pageWidthMm}mm ${PRINT_LAYOUT.pageHeightMm}mm; margin: 0; }
        html, body { margin: 0 !important; padding: 0 !important; width: ${PRINT_LAYOUT.pageWidthMm}mm; background: #fff; }
        body { font-family: Barlow, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .print-document { display: block; width: ${PRINT_LAYOUT.pageWidthMm}mm; margin: 0; padding: 0; }
        .print-page { box-sizing: border-box; position: relative; width: ${PRINT_LAYOUT.pageWidthMm}mm; height: ${PRINT_LAYOUT.pageHeightMm}mm; overflow: hidden; break-inside: avoid; page-break-inside: avoid; break-after: page; page-break-after: always; }
        .print-page:last-child { break-after: auto; page-break-after: auto; }
        .print-art { position: absolute; overflow: hidden; }
        .print-design { position: relative; left: 0; top: 0; width: ${CARD_W}px; height: ${CARD_H}px; transform-origin: top left; }
        .cut-mark { position: absolute; display: block; box-sizing: border-box; }
        .calibration-cross { position: absolute; width: 4mm; border-top: .25mm solid #111; }
        .calibration-cross-vertical { width: 0; height: 4mm; border-top: 0; border-left: .25mm solid #111; }
        .ruler-line { position: absolute; height: 0; border-top: .2mm solid #111; }
        .ruler-line-vertical { width: 0; height: auto; border-top: 0; border-left: .2mm solid #111; }
        .ruler-tick { position: absolute; width: 0; border-left: .2mm solid #111; }
        .ruler-tick-horizontal { position: absolute; height: 0; border-top: .2mm solid #111; }
        .ruler-label, .ruler-unit { position: absolute; transform: translateX(-50%); font: 7pt Barlow, Arial, sans-serif; }
        .ruler-label-vertical { transform: translate(-100%, -50%); }
        .calibration-label { position: absolute; z-index: 1; left: 8mm; top: 3mm; font: 9pt Barlow, Arial, sans-serif; color: #111; }
        .calibration-label strong { font-weight: 700; }
      ` }} />
      <main className="print-document">
        {job.pages.map((page, pageIndex) => {
          const back = page.side === "back";
          const scaleX = back && !page.calibration ? job.profile.back_scale_percent / 100 : 1;
          const scaleY = back && !page.calibration ? job.profile.back_scale_y_percent / 100 : 1;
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
                const widthMm = bleed.widthMm * scaleX;
                const heightMm = bleed.heightMm * scaleY;
                const center = transformBackPointMm(
                  trim.xMm + trim.widthMm / 2,
                  trim.yMm + trim.heightMm / 2,
                  {
                    scaleXPercent: back ? job.profile.back_scale_percent : 100,
                    scaleYPercent: back ? job.profile.back_scale_y_percent : 100,
                    offsetXmm: back ? job.profile.back_offset_x_mm : 0,
                    offsetYmm: back ? job.profile.back_offset_y_mm : 0,
                    flipEdge: job.profile.flip_edge,
                  },
                );
                const leftMm = center.xMm - widthMm / 2;
                const topMm = center.yMm - heightMm / 2;
                const designScaleX = widthMm * 96 / 25.4 / CARD_W;
                const designScaleY = heightMm * 96 / 25.4 / CARD_H;
                const artStyle: CSSProperties = {
                  left: `${leftMm}mm`,
                  top: `${topMm}mm`,
                  width: `${widthMm}mm`,
                  height: `${heightMm}mm`,
                };
                const designStyle: CSSProperties = { transform: `scaleX(${designScaleX}) scaleY(${designScaleY})` };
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
                        {" · "}Skalierung X {job.profile.back_scale_percent.toFixed(1)} % / Y {job.profile.back_scale_y_percent.toFixed(1)} %
                      </>
                    )}
                    {" · "}OBEN ↑
                  </div>
                  {Array.from({ length: PRINT_LAYOUT.rows * PRINT_LAYOUT.columns }, (_, index) => {
                    const rect = getCardRect(Math.floor(index / PRINT_LAYOUT.columns), index % PRINT_LAYOUT.columns, job.profile.gap_mm);
                    const xMm = rect.xMm + rect.widthMm / 2;
                    const yMm = rect.yMm + rect.heightMm / 2;
                    const transform = {
                      scaleXPercent: back ? job.profile.back_scale_percent : 100,
                      scaleYPercent: back ? job.profile.back_scale_y_percent : 100,
                      offsetXmm: back ? job.profile.back_offset_x_mm : 0,
                      offsetYmm: back ? job.profile.back_offset_y_mm : 0,
                      flipEdge: job.profile.flip_edge,
                    };
                    const center = back
                      ? transformBackCalibrationPointMm(xMm, yMm, transform)
                      : transformBackPointMm(xMm, yMm, transform);
                    const leftMm = center.xMm - 2 * transform.scaleXPercent / 100;
                    const topMm = center.yMm - 2 * transform.scaleYPercent / 100;
                    const markWidthMm = 4 * transform.scaleXPercent / 100;
                    const markHeightMm = 4 * transform.scaleYPercent / 100;
                    return (
                      <span key={`cross-${index}`}>
                        <i className="calibration-cross" style={{ left: `${leftMm}mm`, top: `${center.yMm}mm`, width: `${markWidthMm}mm` }} />
                        <i className="calibration-cross calibration-cross-vertical" style={{ left: `${center.xMm}mm`, top: `${topMm}mm`, height: `${markHeightMm}mm` }} />
                      </span>
                    );
                  })}
                  {(() => {
                    return (
                      <>
                        <CalibrationRuler vertical={false} back={back} profile={job.profile} />
                        <CalibrationRuler vertical back={back} profile={job.profile} />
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
