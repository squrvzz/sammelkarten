"use client";

import { useEffect, useMemo, useState } from "react";
import { useCanEdit } from "@/components/ProfileProvider";
import { loadSetting, saveSetting } from "@/lib/settings";
import { DEFAULT_CALCULATOR } from "@/lib/card";
import { calculate, formatEur, formatEur4 } from "@/lib/calc";
import type { CalculatorSettings } from "@/lib/types";

type Key = keyof CalculatorSettings;

const FIELDS: { key: Key; label: string; unit: string; step: number }[] = [
  { key: "students", label: "Anzahl Schüler:innen", unit: "", step: 1 },
  { key: "packsPerStudent", label: "Packs pro Schüler:in", unit: "", step: 1 },
  { key: "cardsPerPack", label: "Karten pro Pack", unit: "", step: 1 },
  { key: "cardsPerSheet", label: "Karten pro Karton-Bogen", unit: "A4: 9", step: 1 },
  { key: "pricePerPack", label: "Preis pro Pack", unit: "€", step: 0.05 },
  { key: "sheetCost", label: "Kosten pro Karton-Bogen", unit: "€", step: 0.01 },
  { key: "tonerPerSheet", label: "Toner pro bedrucktem Bogen", unit: "€", step: 0.01 },
  { key: "foilPerSheet", label: "Folie pro Bogen", unit: "€", step: 0.01 },
  { key: "bagPerPack", label: "Tüte pro Pack", unit: "€", step: 0.01 },
  { key: "oneTimeCosts", label: "Einmalige Kosten", unit: "€", step: 1 },
];

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "good" | "bad" }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 py-2 last:border-0">
      <dt className="text-slate-700">{label}</dt>
      <dd className={`${strong ? "text-xl font-bold" : "font-semibold"} ${tone === "good" ? "text-green-700" : tone === "bad" ? "text-red-700" : ""}`}>{value}</dd>
    </div>
  );
}

export default function CalculatorPage() {
  const canEdit = useCanEdit();
  const [s, setS] = useState<CalculatorSettings>(DEFAULT_CALCULATOR);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    loadSetting<CalculatorSettings>("calculator", DEFAULT_CALCULATOR).then((v) => {
      setS(v);
      setLoaded(true);
    });
  }, []);

  const r = useMemo(() => calculate(s), [s]);

  async function save() {
    const err = await saveSetting("calculator", s);
    setMsg(err ? { kind: "err", text: err } : { kind: "ok", text: "Standardwerte gespeichert." });
  }

  if (!loaded) return <p className="p-4 text-slate-600">Lade …</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <h1 className="font-display text-3xl font-extrabold uppercase">Kalkulation</h1>
        <fieldset className="card-panel grid gap-3 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label htmlFor={f.key}>{f.label}{f.unit && <span className="font-normal text-slate-500"> ({f.unit})</span>}</label>
              <input
                id={f.key}
                type="number"
                inputMode="decimal"
                min={0}
                step={f.step}
                className="input"
                value={Number.isFinite(s[f.key]) ? s[f.key] : ""}
                onChange={(e) => {
                  setS({ ...s, [f.key]: e.target.value === "" ? NaN : parseFloat(e.target.value) });
                  setMsg(null);
                }}
              />
            </div>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          {canEdit ? (
            <button className="btn-primary" onClick={save}>Als Standard speichern</button>
          ) : (
            <span className="text-sm text-slate-600">Nur Lesezugriff: Änderungen gelten nur in dieser Ansicht.</span>
          )}
          <span aria-live="polite" className={`text-sm ${msg?.kind === "err" ? "text-red-700" : "text-green-700"}`}>{msg?.text}</span>
        </div>
      </section>

      <section className="space-y-4 lg:pt-14">
        <div className="card-panel">
          <h2 className="mb-1 font-bold">Ergebnis</h2>
          <dl>
            <Row label="Kosten pro Karte" value={formatEur4(r.costPerCard)} strong />
            <Row label="Kosten pro Pack" value={formatEur4(r.costPerPack)} strong />
            <Row label="Gewinn" value={formatEur(r.profit)} strong tone={r.profit >= 0 ? "good" : "bad"} />
            <Row
              label="Break-even"
              strong
              value={
                r.breakEvenPacks === null
                  ? "nicht erreichbar (Preis deckt die laufenden Kosten nicht)"
                  : r.breakEvenPacks === 0
                    ? "sofort (keine Einmalkosten)"
                    : `${r.breakEvenPacks} Packs${r.breakEvenStudents ? ` (ca. ${r.breakEvenStudents} Schüler:innen)` : ""}`
              }
            />
          </dl>
        </div>
        <div className="card-panel">
          <h2 className="mb-1 font-bold">Details</h2>
          <dl>
            <Row label="Packs insgesamt" value={String(r.packs)} />
            <Row label="Karten insgesamt" value={String(r.cards)} />
            <Row label="Karton-Bögen (aufgerundet)" value={String(r.sheets)} />
            <Row label="Gesamtkosten inkl. Einmalkosten" value={formatEur(r.totalCost)} />
            <Row label="Einnahmen" value={formatEur(r.revenue)} />
          </dl>
        </div>
      </section>
    </div>
  );
}
