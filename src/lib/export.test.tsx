import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { describe, expect, it } from "vitest";
import CardView from "../components/CardView";
import { defaultCard } from "./card";
import { drawImagesOntoCanvas } from "./export";

describe("PNG export image overlay", () => {
  it.skipIf(process.platform !== "linux")("draws the loaded photo into a blank export canvas", async () => {
    const data = defaultCard();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ff0000"/></svg>';
    const photoUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
    const markup = renderToStaticMarkup(createElement(CardView, { data, photoUrl }));
    const browser = await chromium.launch({
      executablePath: await chromiumBinary.executablePath(),
      args: chromiumBinary.args,
      headless: true,
    });
    try {
      const page = await browser.newPage();
      await page.setContent(`<html><body><div id="host" style="position:fixed;left:-20000px;top:0;width:630px;height:880px">${markup}</div></body></html>`);
      const result = await page.evaluate(async (drawSource) => {
        const node = document.querySelector("#host")!.firstElementChild as HTMLElement;
        const image = node.querySelector("img")!;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 1260;
        canvas.height = 1760;
        const draw = new Function(`return (${drawSource})`)() as typeof drawImagesOntoCanvas;
        draw(canvas, node, 2);
        const rect = image.getBoundingClientRect();
        const nodeRect = node.getBoundingClientRect();
        return Array.from(canvas.getContext("2d")!.getImageData(
          (rect.left - nodeRect.left + rect.width / 2) * 2,
          (rect.top - nodeRect.top + rect.height / 2) * 2,
          1,
          1,
        ).data);
      }, drawImagesOntoCanvas.toString());
      expect(result[0]).toBeGreaterThan(200);
      expect(result[1]).toBeLessThan(100);
      expect(result[2]).toBeLessThan(100);
    } finally {
      await browser.close();
    }
  }, 20_000);
});
