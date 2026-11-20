"use client";

import { createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { getFontEmbedCSS, toCanvas } from "html-to-image";
import CardView from "@/components/CardView";
import CardBack from "@/components/CardBack";
import type { CardData, PackData } from "./types";
import { CARD_H, CARD_W } from "./card";

const DPI = 300;
const mm = (v: number) => (v * DPI) / 25.4;

export const A4_W_PX = Math.round(mm(210)); // 2480
export const A4_H_PX = Math.round(mm(297)); // 3508
export const SHEET_CARD_W = Math.round(mm(63)); // 744
export const SHEET_CARD_H = Math.round(mm(88)); // 1039

let fontCssPromise: Promise<string> | null = null;

async function waitForFonts() {
  await Promise.all([
    document.fonts.load('800 50px "Barlow Condensed"'),
    document.fonts.load('700 20px "Barlow Condensed"'),
    document.fonts.load('600 17px "Barlow Condensed"'),
    document.fonts.load('400 15px "Barlow"'),
    document.fonts.load('italic 400 15px "Barlow"'),
    document.fonts.load('700 15px "Barlow"'),
  ]).catch(() => undefined);
  await document.fonts.ready;
}

async function waitForImages(root: HTMLElement) {
  await Promise.all(
    Array.from(root.querySelectorAll("img")).map((img) =>
      img.complete && img.naturalWidth > 0 ? Promise.resolve() : img.decode().catch(() => undefined),
    ),
  );
}

/** Mounts a React element off-screen at its natural size and rasterizes it. */
export async function renderToCanvas(
  element: ReactElement,
  width: number,
  height: number,
  pixelRatio: number,
): Promise<HTMLCanvasElement> {
  await waitForFonts();
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(element));
    const node = host.firstElementChild as HTMLElement;
    await waitForImages(node);
    fontCssPromise ??= getFontEmbedCSS(node);
    const fontEmbedCSS = await fontCssPromise;
    return await toCanvas(node, { pixelRatio, width, height, fontEmbedCSS, cacheBust: false });
  } finally {
    root.unmount();
    host.remove();
  }
}

export function renderCardCanvas(
  data: CardData,
  photoDataUrl: string | null,
  pixelRatio = 2,
  rounded = true,
) {
  return renderToCanvas(
    createElement(CardView, { data, photoUrl: photoDataUrl, rounded }),
    CARD_W,
    CARD_H,
    pixelRatio,
  );
}

/** Fetches an image (e.g. a Supabase signed URL) and returns it as a data URL. */
export async function urlToDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Bild konnte nicht geladen werden (${res.status})`);
  const blob = await res.blob();
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export interface SheetCard {
  data: CardData;
  photoUrl: string | null;
}

/** Slot index (0..8, row by row) whose back lies behind slot i when the sheet is flipped on the long edge. */
export function mirrorIndex(i: number): number {
  const row = Math.floor(i / 3);
  const col = i % 3;
  return row * 3 + (2 - col);
}

function newSheet() {
  const sheet = document.createElement("canvas");
  sheet.width = A4_W_PX;
  sheet.height = A4_H_PX;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const gridW = 3 * mm(63);
  const gridH = 3 * mm(88);
  const x0 = (sheet.width - gridW) / 2;
  const y0 = (sheet.height - gridH) / 2;
  return { sheet, ctx, gridW, gridH, x0, y0 };
}

type SheetGeom = ReturnType<typeof newSheet>;

function drawInSlot(g: SheetGeom, slot: number, raster: CanvasImageSource) {
  const col = slot % 3;
  const row = Math.floor(slot / 3);
  const left = Math.round(g.x0 + col * mm(63));
  const top = Math.round(g.y0 + row * mm(88));
  const right = Math.round(g.x0 + (col + 1) * mm(63));
  const bottom = Math.round(g.y0 + (row + 1) * mm(88));
  g.ctx.drawImage(raster, left, top, right - left, bottom - top);
}

function drawCropMarks(g: SheetGeom) {
  const { ctx, x0, y0, gridW, gridH } = g;
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = Math.max(1, Math.round(mm(0.15))); // ~0.15 mm hairline
  const gap = mm(1.5);
  const len = mm(4);
  ctx.beginPath();
  for (let c = 0; c <= 3; c++) {
    const x = Math.round(x0 + c * mm(63)) + 0.5;
    ctx.moveTo(x, y0 - gap);
    ctx.lineTo(x, y0 - gap - len);
    ctx.moveTo(x, y0 + gridH + gap);
    ctx.lineTo(x, y0 + gridH + gap + len);
  }
  for (let r = 0; r <= 3; r++) {
    const y = Math.round(y0 + r * mm(88)) + 0.5;
    ctx.moveTo(x0 - gap, y);
    ctx.lineTo(x0 - gap - len, y);
    ctx.moveTo(x0 + gridW + gap, y);
    ctx.lineTo(x0 + gridW + gap + len, y);
  }
  ctx.stroke();
}

/**
 * Front sheet: A4 portrait at 300 dpi (2480 x 3508 px): 3x3 cards of 63 x 88 mm, centered,
 * with thin crop marks in the margins at every cut line.
 */
export async function composeSheet(
  cards: SheetCard[],
  opts: { rounded: boolean; cropMarks: boolean },
): Promise<HTMLCanvasElement> {
  const g = newSheet();
  for (let i = 0; i < Math.min(9, cards.length); i++) {
    const c = cards[i];
    drawInSlot(g, i, await renderCardCanvas(c.data, c.photoUrl, 2, opts.rounded));
  }
  if (opts.cropMarks) drawCropMarks(g);
  return g.sheet;
}

/**
 * Back sheet for duplex printing (flip on the long edge). Every slot that holds a front card gets
 * a back, placed in the mirrored column so it ends up exactly behind its front.
 */
export async function composeBackSheet(
  pack: PackData,
  frontCount: number,
  opts: { rounded: boolean; cropMarks: boolean },
): Promise<HTMLCanvasElement> {
  const g = newSheet();
  const raster = await renderToCanvas(createElement(CardBack, { data: pack, rounded: opts.rounded }), CARD_W, CARD_H, 2);
  for (let i = 0; i < Math.min(9, frontCount); i++) drawInSlot(g, mirrorIndex(i), raster);
  if (opts.cropMarks) drawCropMarks(g);
  return g.sheet;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export fehlgeschlagen"))), type, quality),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** One A4-sized image per page. `widthMm` x `heightMm` is the physical page size. */
export async function canvasesToPdfBlob(canvases: HTMLCanvasElement[], widthMm: number, heightMm: number) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: widthMm > heightMm ? "landscape" : "portrait",
    unit: "mm",
    format: [widthMm, heightMm],
    compress: true,
  });
  canvases.forEach((canvas, i) => {
    if (i > 0) pdf.addPage([widthMm, heightMm], widthMm > heightMm ? "landscape" : "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, widthMm, heightMm, undefined, "FAST");
  });
  return pdf.output("blob");
}

export const canvasToPdfBlob = (canvas: HTMLCanvasElement, widthMm: number, heightMm: number) =>
  canvasesToPdfBlob([canvas], widthMm, heightMm);
