import { describe, expect, it } from "vitest";
import { parseForwardedCookies } from "./printCookies";

describe("parseForwardedCookies", () => {
  it("uses the origin without setting a conflicting cookie path", () => {
    const cookies = parseForwardedCookies("sb-token=abc; theme=dark", "https://print.example", true);

    expect(cookies).toEqual([
      {
        name: "sb-token",
        value: "abc",
        url: "https://print.example",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
      {
        name: "theme",
        value: "dark",
        url: "https://print.example",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
  });

  it("ignores empty or malformed cookie entries", () => {
    expect(parseForwardedCookies(" ; no-value; valid=value", "http://localhost:3000", true)).toEqual([
      {
        name: "valid",
        value: "value",
        url: "http://localhost:3000",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
  });
});
