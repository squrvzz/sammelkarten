"use client";

import { createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { getFontEmbedCSS, toCanvas } from "html-to-image";
import CardView from "@/components/CardView";
import type { CardData } from "./types";
import { CARD_H, CARD_W } from "./card";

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
    Array.from(root.querySelectorAll("img")).map(async (img) => {
      if (!img.complete || img.naturalWidth === 0) {
        try {
          await img.decode();
        } catch {
          throw new Error("Das Foto konnte für den Export nicht geladen werden.");
        }
      }
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        throw new Error("Das Foto konnte für den Export nicht geladen werden.");
      }
    }),
  );
}

export function drawImagesOntoCanvas(canvas: HTMLCanvasElement, node: HTMLElement, pixelRatio: number) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("PNG-Export konnte nicht erstellt werden.");
  const nodeRect = node.getBoundingClientRect();
  for (const image of Array.from(node.querySelectorAll("img"))) {
    const rect = image.getBoundingClientRect();
    const style = getComputedStyle(image);
    const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0;
    const borderRight = Number.parseFloat(style.borderRightWidth) || 0;
    const borderTop = Number.parseFloat(style.borderTopWidth) || 0;
    const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0;
    const left = (rect.left - nodeRect.left + borderLeft) * pixelRatio;
    const top = (rect.top - nodeRect.top + borderTop) * pixelRatio;
    const imageWidth = (rect.width - borderLeft - borderRight) * pixelRatio;
    const imageHeight = (rect.height - borderTop - borderBottom) * pixelRatio;
    const radius = Math.max(0, (Number.parseFloat(style.borderTopLeftRadius) || 0) - Math.max(borderLeft, borderTop)) * pixelRatio;

    context.save();
    context.beginPath();
    context.moveTo(left + radius, top);
    context.arcTo(left + imageWidth, top, left + imageWidth, top + imageHeight, radius);
    context.arcTo(left + imageWidth, top + imageHeight, left, top + imageHeight, radius);
    context.arcTo(left, top + imageHeight, left, top, radius);
    context.arcTo(left, top, left + imageWidth, top, radius);
    context.closePath();
    context.clip();
    context.drawImage(image, left, top, imageWidth, imageHeight);
    context.restore();
  }
}

/** Mounts a React element off-screen at its natural size and rasterizes it. */
export async function renderToCanvas(
  element: ReactElement,
  width: number,
  height: number,
  pixelRatio: number,
  drawImages = false,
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
    const canvas = await toCanvas(node, { pixelRatio, width, height, fontEmbedCSS, cacheBust: false });
    if (drawImages) drawImagesOntoCanvas(canvas, node, pixelRatio);
    return canvas;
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
    true,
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
