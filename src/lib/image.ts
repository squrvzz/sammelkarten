"use client";

import {
  PHOTO_H,
  PHOTO_MIN_PRINT_DPI,
  PHOTO_MIN_PRINT_HEIGHT,
  PHOTO_MIN_PRINT_WIDTH,
  PHOTO_W,
} from "./card";

export const MAX_PHOTO_SIDE = 800;
export const PHOTO_ASPECT = PHOTO_W / PHOTO_H;

export interface Crop {
  /** center of the crop window in source image pixels */
  cx: number;
  cy: number;
  /** 1 = image just covers the frame */
  zoom: number;
}

export async function loadBitmap(file: File | Blob): Promise<ImageBitmap> {
  return await createImageBitmap(file, { imageOrientation: "from-image" });
}

/** Size of the crop window in source pixels for a given frame width in screen pixels. */
export function coverScale(iw: number, ih: number, frameW: number, frameH: number) {
  return Math.max(frameW / iw, frameH / ih);
}

export function containScale(iw: number, ih: number, frameW: number, frameH: number) {
  return Math.min(frameW / iw, frameH / ih);
}

export function clampCrop(c: Crop, iw: number, ih: number, frameW: number, frameH: number): Crop {
  const s = coverScale(iw, ih, frameW, frameH) * c.zoom;
  const halfW = frameW / (2 * s);
  const halfH = frameH / (2 * s);
  return {
    zoom: c.zoom,
    cx: Math.min(iw - halfW, Math.max(halfW, c.cx)),
    cy: Math.min(ih - halfH, Math.max(halfH, c.cy)),
  };
}

/** Exports a cropped or fully fitted photo in the card photo window, at up to 800 px. */
export async function cropToJpeg(
  bmp: ImageBitmap,
  crop: Crop,
  frameW: number,
  frameH: number,
  fitWholeImage = false,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  if (fitWholeImage) {
    const outputScale = Math.min(1, MAX_PHOTO_SIDE / Math.max(frameW, frameH));
    const outW = Math.max(1, Math.round(frameW * outputScale));
    const outH = Math.max(1, Math.round(frameH * outputScale));
    const fit = containScale(bmp.width, bmp.height, frameW, frameH);
    const drawW = bmp.width * fit;
    const drawH = bmp.height * fit;
    const minimumSourceWidth = (drawW / frameW) * PHOTO_MIN_PRINT_WIDTH;
    const minimumSourceHeight = (drawH / frameH) * PHOTO_MIN_PRINT_HEIGHT;
    if (bmp.width < minimumSourceWidth || bmp.height < minimumSourceHeight) {
      throw new Error(
        `Für mindestens ${PHOTO_MIN_PRINT_DPI} dpi ist dieser Bildausschnitt zu klein. Bitte ein Bild mit höherer Auflösung verwenden.`,
      );
    }

    canvas.width = outW;
    canvas.height = outH;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);
    const outputFit = containScale(bmp.width, bmp.height, outW, outH);
    const outputW = bmp.width * outputFit;
    const outputH = bmp.height * outputFit;
    ctx.drawImage(bmp, (outW - outputW) / 2, (outH - outputH) / 2, outputW, outputH);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Bild konnte nicht verarbeitet werden"))), "image/jpeg", 0.88),
    );
  }

  const s = coverScale(bmp.width, bmp.height, frameW, frameH) * crop.zoom;
  const srcW = frameW / s;
  const srcH = frameH / s;
  const sx = crop.cx - srcW / 2;
  const sy = crop.cy - srcH / 2;

  const scaleDown = Math.min(1, MAX_PHOTO_SIDE / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scaleDown));
  const outH = Math.max(1, Math.round(srcH * scaleDown));
  if (outW < PHOTO_MIN_PRINT_WIDTH || outH < PHOTO_MIN_PRINT_HEIGHT) {
    throw new Error(
      `Für mindestens ${PHOTO_MIN_PRINT_DPI} dpi muss der Fotoausschnitt mindestens ${PHOTO_MIN_PRINT_WIDTH} × ${PHOTO_MIN_PRINT_HEIGHT} Pixel haben.`,
    );
  }

  canvas.width = outW;
  canvas.height = outH;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff"; // PNG transparency becomes white in JPEG
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(bmp, sx, sy, srcW, srcH, 0, 0, outW, outH);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Bild konnte nicht verarbeitet werden"))), "image/jpeg", 0.88),
  );
}
