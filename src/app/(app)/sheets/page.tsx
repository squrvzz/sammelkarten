"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import CardView from "@/components/CardView";
import CardBack from "@/components/CardBack";
import ScaledBox from "@/components/ScaledBox";
import { useSignedUrls } from "@/lib/useSignedUrls";
import { CARD_H, CARD_W, defaultPack, formatCardNumber, normalizeCard } from "@/lib/card";
import {
  canvasToBlob,
  canvasesToPdfBlob,
  composeBackSheet,
  composeSheet,
  downloadBlob,
  mirrorIndex,
  urlToDataUrl,
} from "@/lib/export";
import type { CardRow, PackData, PackRow } from "@/lib/types";

const MAX = 9;
type Job = "pdf" | "png-front" | "png-back";

export default function SheetsPage() {
  const supabase = useRef(createClient()).current;
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [packs, setPacks] = useState<PackRow[]>([]);
  const [packId, setPackId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [rounded, setRounded] = useState(false);
  const [marks, setMarks] = useState(true);
  const [withBack, setWithBack] = useState(true);
  const [side, setSide] = useState<"front" | "back">("front");
  const [busy, setBusy] = useState<Job | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    supabase.from("cards").select("*").order("number").then(({ data, error }) => {
      if (error) setMsg({ kind: "err", text: error.message });
      setCards((data as CardRow[]) ?? []);
    });
    supabase.from("packs").select("*").order("created_at").then(({ data }) => {
      const list = (data as PackRow[]) ?? [];
      setPacks(list);
      if (list[0]) setPackId(list[0].id);
    });
  }, [supabase]);

  const urls = useSignedUrls((cards ?? []).map((c) => c.photo_path));
  const byId = useMemo(() => new Map((cards ?? []).map((c) => [c.id, c])), [cards]);
  const chosen = selected.map((id) => byId.get(id)).filter(Boolean) as CardRow[];
  const backData: PackData = useMemo(() => {
    const p = packs.find((x) => x.id === packId);
    return { ...defaultPack(), ...(p?.data ?? {}) };
  }, [packs, packId]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (cards ?? []).filter((c) => !n || [c.data.name, c.data.subject, c.data.cardNumber].filter(Boolean).some((s) => s.toLowerCase().includes(n)));
  }, [cards, q]);

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX ? s : [...s, id]));
  }

  async function run(job: Job) {
    if (!chosen.length) return;
    setBusy(job);
    setMsg(null);
    try {
      const opts = { rounded, cropMarks: marks };
      if (job === "png-back") {
        downloadBlob(await canvasToBlob(await composeBackSheet(backData, chosen.length, opts)), "lehrerkarten-bogen-rueckseite.png");
      } else {
        const items = await Promise.all(
          chosen.map(async (c) => ({
            data: normalizeCard(c.data),
            photoUrl: c.photo_path && urls[c.photo_path] ? await urlToDataUrl(urls[c.photo_path]) : null,
          })),
        );
        const front = await composeSheet(items, opts);
        if (job === "png-front") downloadBlob(await canvasToBlob(front), "lehrerkarten-bogen-vorderseite.png");
        else {
          const pages = [front];
          if (withBack) pages.push(await composeBackSheet(backData, chosen.length, opts));
          downloadBlob(await canvasesToPdfBlob(pages, 210, 297), "lehrerkarten-bogen.pdf");
        }
      }
      setMsg({ kind: "ok", text: "Export fertig." });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Export fehlgeschlagen." });
    } finally {
      setBusy(null);
    }
  }

  if (!cards) return <p className="p-4 text-slate-600">Lade …</p>;

  const showBack = side === "back" && withBack;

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
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">Vorschau ({chosen.length}/{MAX})</h2>
              <div className="flex gap-1" role="tablist" aria-label="Seite">
                <button role="tab" aria-selected={!showBack} className={`${!showBack ? "btn-primary" : "btn-secondary"} px-3 py-1`} onClick={() => setSide("front")}>Vorderseite</button>
                <button role="tab" aria-selected={showBack} disabled={!withBack} className={`${showBack ? "btn-primary" : "btn-secondary"} px-3 py-1`} onClick={() => setSide("back")}>Rückseite</button>
              </div>
              {selected.length > 0 && <button className="text-sm underline" onClick={() => setSelected([])}>Leeren</button>}
            </div>
            <div className="mx-auto grid grid-cols-3 border border-slate-300 bg-white shadow-inner" style={{ aspectRatio: "63 / 88", maxWidth: 420, padding: 0 }}>
              {Array.from({ length: MAX }, (_, i) => {
                // On the back sheet the slot shows the back of the card whose front is in the mirrored column.
                const c = showBack ? chosen[mirrorIndex(i)] : chosen[i];
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!c || showBack}
                    onClick={() => c && toggle(c.id)}
                    className="relative block h-full w-full overflow-hidden border border-dashed border-slate-200"
                    aria-label={c ? (showBack ? `Rückseite zu ${c.data.name}` : `${c.data.name} entfernen`) : `Platz ${i + 1} frei`}
                  >
                    {c && (
                      <ScaledBox w={CARD_W} h={CARD_H}>
                        {showBack ? (
                          <CardBack data={backData} rounded={rounded} />
                        ) : (
                          <CardView data={c.data} photoUrl={c.photo_path ? urls[c.photo_path] : null} rounded={rounded} />
                        )}
                      </ScaledBox>
                    )}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={withBack} onChange={(e) => { setWithBack(e.target.checked); if (!e.target.checked) setSide("front"); }} /> Rückseite für doppelseitigen Druck</label>
            {withBack && (
              <div>
                <label htmlFor="back-pack">Rückseite aus Pack</label>
                <select id="back-pack" className="input" value={packId} onChange={(e) => setPackId(e.target.value)}>
                  {packs.length === 0 && <option value="">Standard (noch kein Pack gespeichert)</option>}
                  {packs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <p className="mt-1 text-xs text-slate-500">Serientext, Schulname und Farbe kommen vom Pack und lassen sich unter „Booster“ ändern.</p>
              </div>
            )}
            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={marks} onChange={(e) => setMarks(e.target.checked)} /> Schnittmarken</label>
            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={rounded} onChange={(e) => setRounded(e.target.checked)} /> Abgerundete Kartenecken (sonst bis zum Rand, zum geraden Schneiden)</label>

            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={!chosen.length || !!busy} onClick={() => run("pdf")}>
                {busy === "pdf" ? "Erzeuge PDF …" : withBack ? "PDF (Vorder- + Rückseite)" : "PDF herunterladen"}
              </button>
              <button className="btn-secondary" disabled={!chosen.length || !!busy} onClick={() => run("png-front")}>{busy === "png-front" ? "Erzeuge PNG …" : "PNG Vorderseite"}</button>
              {withBack && <button className="btn-secondary" disabled={!chosen.length || !!busy} onClick={() => run("png-back")}>{busy === "png-back" ? "Erzeuge PNG …" : "PNG Rückseite"}</button>}
            </div>
            {withBack && (
              <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                Drucken: Duplex, <strong>Wenden an der langen Kante</strong>, Skalierung 100 % (nicht „An Seite anpassen“). Die Rückseite ist gespiegelt angeordnet, damit sie genau hinter der Vorderseite liegt.
              </p>
            )}
            <p aria-live="polite" className={`text-sm ${msg?.kind === "err" ? "text-red-700" : "text-green-700"}`}>{msg?.text}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
