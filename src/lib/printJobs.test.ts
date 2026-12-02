import { describe, expect, it } from "vitest";
import { readPrintFontFaces } from "./printJobs";

describe("readPrintFontFaces", () => {
  it("embeds the local Barlow font files used by print documents", async () => {
    const fontFaces = await readPrintFontFaces();

    expect(fontFaces.match(/@font-face/g)).toHaveLength(8);
    expect(fontFaces).toContain('font-family:"Barlow"');
    expect(fontFaces).toContain('font-family:"Barlow Condensed"');
  });
});
