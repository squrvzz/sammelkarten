"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useCanEdit, useProfile } from "@/components/ProfileProvider";
import { loadSetting, saveSetting } from "@/lib/settings";
import { DEFAULT_CALCULATOR } from "@/lib/card";
import { buildPrintQueue, calculate, formatEur, formatEur4, type PrintQueueRow } from "@/lib/calc";
import type { CalculatorSettings, CardRow } from "@/lib/types";

type Key = keyof CalculatorSettings;
const MAX_PRINT_CARDS = 9000;

const FIELDS: { key: Key; label: string; unit: string; step: number }[] = [
  { key: "students", label: "Schüler:innen", unit: "", step: 1 },
  { key: "packsPerStudent", label: "Packs pro Schüler:in (Ø)", unit: "", step: 0.001 },
  { key: "teachers", label: "Lehrer:innen / Kartenvorlagen", unit: "", step: 1 },
  { key: "cardsPerPack", label: "Karten pro Pack", unit: "", step: 1 },
  { key: "specialsPerTeacher", label: "Specials pro Lehrer:in", unit: "1–3", step: 1 },
  { key: "reservePercent", label: "Reserve", unit: "%", step: 1 },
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
  const isAdmin = useProfile().role === "admin";
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [s, setS] = useState<CalculatorSettings>(DEFAULT_CALCULATOR);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [editableQueueRows, setEditableQueueRows] = useState<PrintQueueRow[] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    Promise.all([
      loadSetting<CalculatorSettings>("calculator", DEFAULT_CALCULATOR),
      supabase.from("cards").select("*").order("number"),
    ]).then(([settings, result]) => {
      const oldTotalPacks = Number.isFinite(settings.totalPacks) ? settings.totalPacks : 0;
      const expectedTotalPacks = Math.round(settings.students * settings.packsPerStudent);
      const migrated = oldTotalPacks !== expectedTotalPacks && settings.students > 0
        ? { ...settings, packsPerStudent: oldTotalPacks / settings.students }
        : settings;
      setS({ ...migrated, totalPacks: Math.round(migrated.students * migrated.packsPerStudent) });
      if (result.error) setMsg({ kind: "err", text: `Karten konnten nicht geladen werden: ${result.error.message}` });
      setCards((result.data as CardRow[]) ?? []);
      setLoaded(true);
    }).catch((error: unknown) => {
      setMsg({ kind: "err", text: error instanceof Error ? error.message : "Daten konnten nicht geladen werden." });
      setLoaded(true);
    });
  }, [supabase]);

  const r = useMemo(() => calculate(s), [s]);
  const queue = buildPrintQueue(cards, r);
  const queueSignature = JSON.stringify(queue.rows);

  useEffect(() => {
    setEditableQueueRows(null);
  }, [queueSignature]);

  const visibleQueueRows = editableQueueRows ?? queue.rows;
  const validQueueRows = visibleQueueRows.filter((item) => item.copies > 0);
  const queueCardCount = validQueueRows.reduce((total, item) => total + item.copies, 0);

  async function save() {
    const err = await saveSetting("calculator", { ...s, totalPacks: r.packs });
    setMsg(err ? { kind: "err", text: err } : { kind: "ok", text: "Standardwerte gespeichert." });
  }

  function applyPrintQueue() {
    if (queue.missingNormalCards || queue.missingSpecialCards) {
      setMsg({
        kind: "err",
        text: "Druckwarteschlange unvollständig: Lege zuerst mindestens eine Karte im Builder an.",
      });
      return;
    }
    if (!queueCardCount) {
      setMsg({ kind: "err", text: "Die Druckwarteschlange enthält keine Karten." });
      return;
    }
    if (queueCardCount > MAX_PRINT_CARDS) {
      setMsg({ kind: "err", text: `Die Druckwarteschlange darf höchstens ${MAX_PRINT_CARDS} Karten enthalten.` });
      return;
    }
    try {
      const entries = validQueueRows.flatMap((item) =>
        Array.from({ length: item.copies }, () => ({ cardId: item.cardId, cardType: item.cardType })),
      );
      localStorage.setItem("lk-print-queue", JSON.stringify(entries));
      router.push("/sheets?queue=1");
    } catch (error) {
      setMsg({ kind: "err", text: error instanceof Error ? error.message : "Druckwarteschlange konnte nicht gespeichert werden." });
    }
  }

  if (!loaded) return <p className="p-4 text-slate-600">Lade …</p>;

  const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 1 });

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
                min={f.key === "specialsPerTeacher" ? 1 : f.key === "students" || f.key === "teachers" || f.key === "cardsPerPack" ? 1 : 0}
                max={f.key === "specialsPerTeacher" ? 3 : undefined}
                required={f.key === "students" || f.key === "teachers" || f.key === "cardsPerPack"}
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
            <Row label="Karten gesamt pro Lehrer:in (Ø)" value={number.format(r.cardsPerTeacher)} />
            <Row label="Normale Karten pro Lehrer:in (Ø)" value={number.format(r.normalCardsPerTeacher)} />
            <Row label="Specials pro Lehrer:in" value={String(r.specialsPerTeacher)} />
            <Row label="Karten gesamt inkl. Reserve" value={String(r.printCards)} strong />
            <Row label="Chance auf mindestens ein Special pro Pack" value={percent.format(r.chanceAtLeastOneSpecial)} />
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
            <Row label="Packs insgesamt (Schüler:innen × Packs pro Schüler:in)" value={String(r.packs)} />
            <Row label="Karten ohne Reserve" value={String(r.cards)} />
            <Row label="Lehrerkarten im Set" value={`${cards.length} von ${r.teachers}`} />
            <Row label="Karton-Bögen (aufgerundet)" value={String(r.sheets)} />
            <Row label="Gesamtkosten inkl. Einmalkosten" value={formatEur(r.totalCost)} />
            <Row label="Einnahmen" value={formatEur(r.revenue)} />
          </dl>
        </div>
        <div className="card-panel">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Druckwarteschlange</h2>
            <button type="button" className="btn-primary" onClick={applyPrintQueue} disabled={!queueCardCount}>
              Bögen für /sheets befüllen
            </button>
          </div>
          {(queue.missingNormalCards || queue.missingSpecialCards) && (
            <p className="mb-2 text-sm text-amber-800">Lege mindestens eine Karte im Builder an; dieselbe Karte kann in der Druckansicht normal und als Special verwendet werden.</p>
          )}
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-1">Lehrerkarte</th>
                  <th>Druckansicht</th>
                  <th className="text-right">Kopien</th>
                  {isAdmin && <th className="pl-2">Aktionen</th>}
                </tr>
              </thead>
              <tbody>
                {visibleQueueRows.map((item, index) => (
                  <tr key={`${item.cardId}-${item.cardType}-${index}`} className="border-b border-slate-100">
                    <td className="py-1">{item.cardNumber}. {item.cardName}</td>
                    <td>
                      {isAdmin ? (
                        <select
                          aria-label={`Druckansicht für ${item.cardName}`}
                          className="rounded border border-slate-300 bg-white px-2 py-1"
                          value={item.cardType}
                          onChange={(event) => {
                            const cardType = event.target.value === "special" ? "special" : "normal";
                            setEditableQueueRows(visibleQueueRows.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, cardType } : row,
                            ));
                          }}
                        >
                          <option value="normal">Normal</option>
                          <option value="special">Special</option>
                        </select>
                      ) : item.cardType === "special" ? "Special" : "Normal"}
                    </td>
                    <td className="text-right">
                      {isAdmin ? (
                        <input
                          type="number"
                          aria-label={`Kopien für ${item.cardName} (${item.cardType === "special" ? "Special" : "Normal"})`}
                          min={0}
                          max={MAX_PRINT_CARDS}
                          step={1}
                          className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right"
                          value={item.copies || ""}
                          onChange={(event) => {
                            const value = event.target.value === "" ? 0 : Number(event.target.value);
                            if (!Number.isInteger(value) || value < 0 || value > MAX_PRINT_CARDS) return;
                            setEditableQueueRows(visibleQueueRows.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, copies: value } : row,
                            ));
                          }}
                        />
                      ) : item.copies}
                    </td>
                    {isAdmin && (
                      <td className="pl-2">
                        <button
                          type="button"
                          className="text-sm text-red-700 underline"
                          onClick={() => setEditableQueueRows(visibleQueueRows.filter((_, rowIndex) => rowIndex !== index))}
                        >
                          Löschen
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {visibleQueueRows.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 4 : 3} className="py-2 text-slate-500">
                      {editableQueueRows ? "Alle Zeilen wurden aus der Warteschlange gelöscht." : "Noch keine passenden Kartendesigns vorhanden."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Pro Lehrerkarte im Durchschnitt: {number.format(r.normalCardsPerTeacher)} normale Karten + {number.format(r.specialsPerTeacher)} Specials.
            {" "}Gesamt {queueCardCount} Karten auf {Math.ceil(queueCardCount / 9)} Druckbögen (9 Karten pro Bogen). Die Verteilung wird zunächst je Druckansicht gleichmäßig berechnet; Admins können Druckansicht und Kopien pro Zeile anpassen.
          </p>
        </div>
      </section>
    </div>
  );
}
