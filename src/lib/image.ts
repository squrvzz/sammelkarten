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

export function getFittedOutputSize(width: number, height: number, maxSide = MAX_PHOTO_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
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
    const output = getFittedOutputSize(bmp.width, bmp.height);
    canvas.width = output.width;
    canvas.height = output.height;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, output.width, output.height);
    ctx.drawImage(bmp, 0, 0, output.width, output.height);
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
