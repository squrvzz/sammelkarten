import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CardView from "./CardView";
import { defaultCard } from "../lib/card";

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
    expect(markup).not.toContain("Nicht anzeigen");
    expect(markup).not.toContain("Auch nicht anzeigen");
  });

  it("scales all card text from the saved font size setting", () => {
    const data = defaultCard();
    data.fontScalePercent = 120;
    const markup = renderToStaticMarkup(createElement(CardView, { data }));
    expect(markup).toContain("font-size:24px");
    expect(markup).toContain("font-size:21.6px");
  });
});
