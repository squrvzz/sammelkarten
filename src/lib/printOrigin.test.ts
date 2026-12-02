import { describe, expect, it } from "vitest";
import { resolvePrintRenderOrigin } from "./printOrigin";

describe("resolvePrintRenderOrigin", () => {
  it("uses the Vercel deployment host instead of localhost", () => {
    expect(resolvePrintRenderOrigin(
      "http://localhost:3000/api/print-pdf",
      undefined,
      "cards-git-main-school.vercel.app",
    )).toBe("https://cards-git-main-school.vercel.app");
  });

  it("prefers an explicit render origin", () => {
    expect(resolvePrintRenderOrigin(
      "https://cards.example.com/api/print-pdf",
      "http://print.internal:3000/",
      "cards.vercel.app",
    )).toBe("http://print.internal:3000");
  });

  it("uses the incoming Vercel domain when one is available", () => {
    expect(resolvePrintRenderOrigin(
      "https://cards.example.com/api/print-pdf",
      undefined,
      "cards-git-main-school.vercel.app",
    )).toBe("https://cards.example.com");
  });

  it("uses the incoming request origin for local deployments", () => {
    expect(resolvePrintRenderOrigin("http://localhost:3000/api/print-pdf")).toBe("http://localhost:3000");
  });
});
