"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import CardView from "@/components/CardView";
import ScaledBox from "@/components/ScaledBox";
import { useSignedUrls } from "@/lib/useSignedUrls";
import { CARD_H, CARD_W, formatCardNumber, normalizeCard } from "@/lib/card";
import { canvasToBlob, canvasToPdfBlob, composeSheet, downloadBlob, urlToDataUrl } from "@/lib/export";
import type { CardRow } from "@/lib/types";

const MAX = 9;

export default function SheetsPage() {
  const supabase = useRef(createClient()).current;
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [rounded, setRounded] = useState(false);
  const [marks, setMarks] = useState(true);
  const [busy, setBusy] = useState<null | "png" | "pdf">(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    supabase.from("cards").select("*").order("number").then(({ data, error }) => {
      if (error) setMsg({ kind: "err", text: error.message });
      setCards((data as CardRow[]) ?? []);
    });
  }, [supabase]);

  const urls = useSignedUrls((cards ?? []).map((c) => c.photo_path));
  const byId = useMemo(() => new Map((cards ?? []).map((c) => [c.id, c])), [cards]);
  const chosen = selected.map((id) => byId.get(id)).filter(Boolean) as CardRow[];

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (cards ?? []).filter((c) => !n || [c.data.name, c.data.subject, c.data.cardNumber].filter(Boolean).some((s) => s.toLowerCase().includes(n)));
  }, [cards, q]);

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX ? s : [...s, id]));
  }

  async function run(kind: "png" | "pdf") {
    if (!chosen.length) return;
    setBusy(kind);
    setMsg(null);
    try {
      const items = await Promise.all(
        chosen.map(async (c) => ({
          data: normalizeCard(c.data),
          photoUrl: c.photo_path && urls[c.photo_path] ? await urlToDataUrl(urls[c.photo_path]) : null,
        })),
      );
      const sheet = await composeSheet(items, { rounded, cropMarks: marks });
      if (kind === "png") downloadBlob(await canvasToBlob(sheet), "lehrerkarten-bogen.png");
      else downloadBlob(await canvasToPdfBlob(sheet, 210, 297), "lehrerkarten-bogen.pdf");
      setMsg({ kind: "ok", text: "Export fertig." });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Export fehlgeschlagen." });
    } finally {
      setBusy(null);
    }
  }

  if (!cards) return <p className="p-4 text-slate-600">Lade …</p>;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-extrabold uppercase">Druckbögen</h1>
      <p className="text-sm text-slate-600">
        A4 hochkant, 3 × 3 Karten à 63 × 88 mm, zentriert, 300 dpi, mit dünnen Schnittmarken. Wähle bis zu {MAX} Karten.
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        <section className="space-y-3">
          <input type="search" aria-label="Karten suchen" placeholder="Suchen …" className="input mt-0" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="grid max-h-[70vh] gap-2 overflow-auto sm:grid-cols-2">
            {list.map((c) => {
              const on = selected.includes(c.id);
              const full = !on && selected.length >= MAX;
              return (
                <li key={c.id}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-2 ${on ? "border-brand bg-blue-50" : "border-slate-200 bg-white"} ${full ? "opacity-50" : ""}`}>
                    <input type="checkbox" checked={on} disabled={full} onChange={() => toggle(c.id)} className="h-5 w-5" />
                    <span className="font-semibold">{formatCardNumber(c.number, 30).split("/")[0]}</span>
                    <span className="truncate">{c.data.name || "Ohne Name"}</span>
                    <span className="ml-auto truncate text-sm text-slate-500">{c.data.subject}</span>
                  </label>
                </li>
              );
            })}
            {list.length === 0 && <li className="text-slate-600">Keine Karten.</li>}
          </ul>
        </section>

        <section className="space-y-3">
          <div className="card-panel space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Vorschau ({chosen.length}/{MAX})</h2>
              {selected.length > 0 && <button className="text-sm underline" onClick={() => setSelected([])}>Leeren</button>}
            </div>
            <div className="mx-auto grid grid-cols-3 border border-slate-300 bg-white shadow-inner" style={{ aspectRatio: "63 / 88", maxWidth: 420, padding: 0 }}>
              {Array.from({ length: MAX }, (_, i) => {
                const c = chosen[i];
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!c}
                    onClick={() => c && toggle(c.id)}
                    className="relative block h-full w-full overflow-hidden border border-dashed border-slate-200"
                    aria-label={c ? `${c.data.name} entfernen` : `Platz ${i + 1} frei`}
                  >
                    {c && (
                      <ScaledBox w={CARD_W} h={CARD_H}>
                        <CardView data={c.data} photoUrl={c.photo_path ? urls[c.photo_path] : null} rounded={rounded} />
                      </ScaledBox>
                    )}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={marks} onChange={(e) => setMarks(e.target.checked)} /> Schnittmarken</label>
            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={rounded} onChange={(e) => setRounded(e.target.checked)} /> Abgerundete Kartenecken (sonst bis zum Rand, zum geraden Schneiden)</label>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={!chosen.length || !!busy} onClick={() => run("png")}>{busy === "png" ? "Erzeuge PNG …" : "PNG herunterladen"}</button>
              <button className="btn-primary" disabled={!chosen.length || !!busy} onClick={() => run("pdf")}>{busy === "pdf" ? "Erzeuge PDF …" : "PDF herunterladen"}</button>
            </div>
            <p aria-live="polite" className={`text-sm ${msg?.kind === "err" ? "text-red-700" : "text-green-700"}`}>{msg?.text}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
