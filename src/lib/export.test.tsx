import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { describe, expect, it } from "vitest";
import CardView from "../components/CardView";
import { defaultCard } from "./card";
import { drawImagesOntoCanvas } from "./export";

describe("PNG export image overlay", () => {
  it.skipIf(process.platform !== "linux")("draws a loaded JPEG photo into the export canvas", async () => {
    const data = defaultCard();
    const markup = renderToStaticMarkup(createElement(CardView, { data, photoUrl: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" }));
    const browser = await chromium.launch({
      executablePath: await chromiumBinary.executablePath(),
      args: chromiumBinary.args,
      headless: true,
    });
    try {
      const page = await browser.newPage();
      await page.setContent(`<html><body><div id="host" style="position:fixed;left:-20000px;top:0;width:630px;height:880px">${markup}</div></body></html>`);
      const result = await page.evaluate(async ({ drawSource }) => {
        const node = document.querySelector("#host")!.firstElementChild as HTMLElement;
        const image = node.querySelector("img")!;
        const source = document.createElement("canvas");
        source.width = source.height = 100;
        const sourceContext = source.getContext("2d")!;
        sourceContext.fillStyle = "#ff0000";
        sourceContext.fillRect(0, 0, 100, 100);
        image.src = source.toDataURL("image/jpeg", 0.88);
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 1260;
        canvas.height = 1760;
        const nodeRect = node.getBoundingClientRect();
        const rect = image.getBoundingClientRect();
        const coordinates = [
          (rect.left - nodeRect.left + rect.width / 2) * 2,
          (rect.top - nodeRect.top + rect.height / 2) * 2,
        ];
        const context = canvas.getContext("2d")!;
        const draw = new Function(`return (${drawSource})`)() as typeof drawImagesOntoCanvas;
        draw(canvas, node, 2);
        const after = Array.from(context.getImageData(coordinates[0], coordinates[1], 1, 1).data);
        return after;
      }, { drawSource: drawImagesOntoCanvas.toString() });
      expect(result[0]).toBeGreaterThan(200);
      expect(result[1]).toBeLessThan(100);
      expect(result[2]).toBeLessThan(100);
    } finally {
      await browser.close();
    }
  }, 20_000);
});
