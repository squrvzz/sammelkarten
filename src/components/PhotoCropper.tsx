"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PHOTO_ASPECT, clampCrop, containScale, coverScale, cropToJpeg, loadBitmap, type Crop } from "@/lib/image";

const FRAME_W = 440;
const FRAME_H = Math.round(FRAME_W / PHOTO_ASPECT);

/** Modal: drag to move, slider or wheel to zoom. Emits a JPEG blob of at most 800 px. */
export default function PhotoCropper({
  file,
  onCancel,
  onDone,
}: {
  file: File;
  onCancel: () => void;
  onDone: (blob: Blob) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState<Crop>({ cx: 0, cy: 0, zoom: 1 });
  const [fitWholeImage, setFitWholeImage] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    loadBitmap(file)
      .then((b) => {
        if (!alive) return;
        setBmp(b);
        setFitWholeImage(true);
        setCrop(clampCrop({ cx: b.width / 2, cy: b.height / 2, zoom: 1 }, b.width, b.height, FRAME_W, FRAME_H));
      })
      .catch(() => alive && setError("Das Bild konnte nicht gelesen werden."));
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !bmp) return;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, FRAME_W, FRAME_H);
    if (fitWholeImage) {
      const s = containScale(bmp.width, bmp.height, FRAME_W, FRAME_H);
      const width = bmp.width * s;
      const height = bmp.height * s;
      ctx.drawImage(bmp, (FRAME_W - width) / 2, (FRAME_H - height) / 2, width, height);
    } else {
      const s = coverScale(bmp.width, bmp.height, FRAME_W, FRAME_H) * crop.zoom;
      ctx.drawImage(bmp, crop.cx - FRAME_W / (2 * s), crop.cy - FRAME_H / (2 * s), FRAME_W / s, FRAME_H / s, 0, 0, FRAME_W, FRAME_H);
    }
  }, [bmp, crop, fitWholeImage]);

  const update = useCallback(
    (fn: (c: Crop) => Crop) => {
      if (!bmp) return;
      setError(null);
      setCrop((c) => clampCrop(fn(c), bmp.width, bmp.height, FRAME_W, FRAME_H));
    },
    [bmp],
  );

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current || !bmp || fitWholeImage) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = { x: e.clientX, y: e.clientY };
    const s = coverScale(bmp.width, bmp.height, FRAME_W, FRAME_H) * crop.zoom;
    update((c) => ({ ...c, cx: c.cx - dx / s, cy: c.cy - dy / s }));
  }

  async function confirm() {
    if (!bmp) return;
    setBusy(true);
    try {
      onDone(await cropToJpeg(bmp, crop, FRAME_W, FRAME_H, fitWholeImage));
    } catch (cropError) {
      setError(cropError instanceof Error ? cropError.message : "Das Bild konnte nicht verarbeitet werden.");
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Foto zuschneiden" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="card-panel w-full max-w-[520px] space-y-3">
        <h2 className="text-lg font-bold">Foto zuschneiden</h2>
        <p className="text-sm text-slate-600">
          Standardmäßig bleibt das ganze Bild sichtbar. Beim Zuschneiden wird der gewählte Ausschnitt verwendet. Für 300 dpi wird eine passende Auflösung geprüft; maximal 800 px.
        </p>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        {bmp && (
          <div className="flex justify-center">
            <canvas
              ref={canvasRef}
              width={FRAME_W}
              height={FRAME_H}
              className="max-w-full cursor-grab touch-none rounded-lg border border-slate-300 active:cursor-grabbing"
              style={{ aspectRatio: `${FRAME_W} / ${FRAME_H}` }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => (drag.current = null)}
              onWheel={(e) => update((c) => ({ ...c, zoom: Math.min(4, Math.max(1, c.zoom - e.deltaY * 0.002)) }))}
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={fitWholeImage ? "btn-primary" : "btn-secondary"}
            aria-pressed={fitWholeImage}
            onClick={() => setFitWholeImage(true)}
          >
            Ganzes Bild
          </button>
          <button
            type="button"
            className={!fitWholeImage ? "btn-primary" : "btn-secondary"}
            aria-pressed={!fitWholeImage}
            onClick={() => setFitWholeImage(false)}
          >
            Zuschneiden
          </button>
        </div>
        {!fitWholeImage && <div>
          <label htmlFor="zoom">Zoom</label>
          <input
            id="zoom"
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={crop.zoom}
            disabled={!bmp}
            onChange={(e) => update((c) => ({ ...c, zoom: parseFloat(e.target.value) }))}
            className="mt-1 w-full"
          />
        </div>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel}>Abbrechen</button>
          <button type="button" className="btn-primary" disabled={!bmp || busy} onClick={confirm}>Übernehmen</button>
        </div>
      </div>
    </div>
  );
}
