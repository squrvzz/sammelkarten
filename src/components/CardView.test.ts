import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CardBack from "./CardBack";
import CardView from "./CardView";
import { defaultCard, defaultPack, normalizeCard } from "../lib/card";

describe("CardView", () => {
  it("maps existing card data to CardFront without rendering retired fields", () => {
    const data = defaultCard(4, 20);
    data.title = "FACHLEHRKRAFT";
    data.name = "Andreas Grundschöttel";
    data.geduld = 95;
    data.subject = "Mathematik";
    data.room = "204";
    data.quote = "Immer mit Ruhe";
    data.attacks[0] = { name: "Kopfrechnen", damage: "80", description: "Nicht anzeigen", cost: 1 };
    data.attacks[1] = { name: "Hausaufgabe", damage: "60+", description: "Auch nicht anzeigen", cost: 2 };
    data.attacks.push({ name: "Dritter Angriff", damage: "40", description: "", cost: 1 });
    data.weakness = "Kaffee";
    data.resistance = "Montag";
    data.retreat = "Nicht anzeigen";
    data.illustrator = "A. Künstlerin";

    const markup = renderToStaticMarkup(createElement(CardView, { data, photoUrl: "/ada.jpg" }));

    expect(markup).toContain("FACHLEHRKRAFT");
    expect(markup).toContain("Andreas Grundschöttel");
    expect(markup).toContain("white-space:nowrap");
    expect(markup).toContain("95");
    expect(markup).toContain("Mathematik · 204 · „Immer mit Ruhe“");
    expect(markup).toContain("Kopfrechnen");
    expect(markup).toContain("80");
    expect(markup).toContain("Hausaufgabe");
    expect(markup).toContain("60");
    expect(markup).not.toContain("Dritter Angriff");
    expect(markup).toContain("Schwäche");
    expect(markup).toContain("Kaffee");
    expect(markup).toContain("Resistenz");
    expect(markup).toContain("Montag");
    expect(markup).toContain("A. Künstlerin");
    expect(markup).toContain("004/020");
    expect(markup).toContain("object-fit:contain");
    expect(markup).toContain("max-height:100%");
    expect(markup).toContain("text-align:left");
    expect(markup).toContain("overflow-wrap:anywhere");
    expect(markup).toContain("border:6px solid #dce5e7");
    expect(markup).not.toContain("blur(");
    expect(markup).not.toContain("Nicht anzeigen");
    expect(markup).not.toContain("Auch nicht anzeigen");
  });

  it("scales each card field independently", () => {
    const data = defaultCard();
    data.nameFontScalePercent = 110;
    data.attack1FontScalePercent = 120;
    data.attack2FontScalePercent = 90;
    data.weaknessFontScalePercent = 80;
    data.resistanceFontScalePercent = 130;
    data.attacks[0].name = "Lernen";
    data.attacks[1].name = "Lesen";
    data.weakness = "Kaffee";
    data.resistance = "Montag";
    const markup = renderToStaticMarkup(createElement(CardView, { data }));
    expect(markup).toContain("font-size:55px");
    expect(markup).toContain("font-size:28.8px");
    expect(markup).toContain("font-size:21.6px");
    expect(markup).toContain("font-size:14.4px");
    expect(markup).toContain("font-size:23.4px");
  });

  it("fits long defense values inside the stat box", () => {
    const data = defaultCard();
    data.resistance = "Schleimen und Betteln";
    const markup = renderToStaticMarkup(createElement(CardView, { data }));

    expect(markup).toContain("Schleimen und Betteln");
    expect(markup).toContain("font-size:23.8px");
    expect(markup).toContain("max-height:1.6em");
    expect(markup).toContain("overflow-wrap:anywhere");
    expect(markup).toContain("text-align:right");
  });

  it("maps legacy global font size onto cards without field-specific settings", () => {
    const data = normalizeCard({ fontScalePercent: 115 });
    expect(data.nameFontScalePercent).toBe(115);
    expect(data.attack1FontScalePercent).toBe(115);
    expect(data.attack2FontScalePercent).toBe(115);
    expect(data.weaknessFontScalePercent).toBe(115);
    expect(data.resistanceFontScalePercent).toBe(115);
  });

  it("uses a framed gold special design without defensive or offensive sections", () => {
    const data = defaultCard();
    data.cardType = "special";
    data.attacks[0].name = "Hidden attack";
    data.weakness = "Hidden weakness";
    const markup = renderToStaticMarkup(createElement(CardView, { data }));
    const normalMarkup = renderToStaticMarkup(createElement(CardView, { data: defaultCard() }));

    expect(markup).toContain("SPECIAL");
    expect(markup).toContain("#e6c46a");
    expect(markup).toContain("radial-gradient(ellipse at center");
    expect(markup).not.toContain("DEFENSIV");
    expect(markup).not.toContain("OFFENSIV");
    expect(markup).not.toContain("Hidden attack");
    expect(markup).not.toContain("Hidden weakness");
    expect(normalMarkup).not.toContain("SPECIAL EDITION");
    expect(normalMarkup).not.toContain("radial-gradient(ellipse at center");
  });

  it("uses the same corner radius on front and back, controlled by rounded", () => {
    const data = defaultCard(1, 20);
    const pack = defaultPack();
    // outer card radius is either 36 (rounded) or 0; inner elements use other values
    const radius = (markup: string) => /border-radius:(36|0)(?:px)?[;"]/.exec(markup)?.[1];
    for (const rounded of [true, false]) {
      const front = renderToStaticMarkup(createElement(CardView, { data, rounded }));
      const back = renderToStaticMarkup(createElement(CardBack, { data: pack, rounded }));
      expect(radius(front)).toBe(rounded ? "36" : "0");
      expect(radius(back)).toBe(radius(front));
    }
    const defaults = renderToStaticMarkup(createElement(CardView, { data }));
    expect(radius(defaults)).toBe("36");
  });
});
