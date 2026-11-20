"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useCanEdit, useProfile } from "@/components/ProfileProvider";
import CardView from "@/components/CardView";
import ScaledBox from "@/components/ScaledBox";
import { useSignedUrls } from "@/lib/useSignedUrls";
import { loadSetting, saveSetting } from "@/lib/settings";
import { CARD_H, CARD_W, DEFAULT_TOTAL, formatCardNumber, normalizeCard } from "@/lib/card";
import type { CardRow, SeriesSettings } from "@/lib/types";

export default function CardsPage() {
  const supabase = useRef(createClient()).current;
  const canEdit = useCanEdit();
  const profile = useProfile();

  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [total, setTotal] = useState(DEFAULT_TOTAL);
  const [totalDraft, setTotalDraft] = useState(String(DEFAULT_TOTAL));
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [view, setView] = useState<"grid" | "checklist">("grid");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("cards").select("*").order("number");
    if (error) setMsg({ kind: "err", text: error.message });
    setCards((data as CardRow[]) ?? []);
  }, [supabase]);

  useEffect(() => {
    void load();
    loadSetting<SeriesSettings>("series", { total: DEFAULT_TOTAL }).then((s) => {
      setTotal(s.total);
      setTotalDraft(String(s.total));
    });
  }, [load]);

  const urls = useSignedUrls((cards ?? []).map((c) => c.photo_path));

  const subjects = useMemo(
    () => Array.from(new Set((cards ?? []).map((c) => c.data.subject?.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "de")),
    [cards],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (cards ?? []).filter((c) => {
      if (subject && c.data.subject !== subject) return false;
      if (!needle) return true;
      return [c.data.name, c.data.subject, c.data.room, c.data.title, c.data.cardNumber]
        .filter(Boolean)
        .some((s) => s.toLowerCase().includes(needle));
    });
  }, [cards, q, subject]);

  const byNumber = useMemo(() => new Map((cards ?? []).map((c) => [c.number, c])), [cards]);
  const missing = useMemo(() => Array.from({ length: total }, (_, i) => i + 1).filter((n) => !byNumber.has(n)), [total, byNumber]);

  const canDelete = (c: CardRow) => profile.role === "admin" || (profile.role === "editor" && c.created_by === profile.id);

  async function duplicate(c: CardRow) {
    setBusy(c.id);
    setMsg(null);
    try {
      const taken = new Set((cards ?? []).map((x) => x.number));
      let n = 1;
      while (taken.has(n)) n++;
      if (n > 999) throw new Error("Keine freie Nummer mehr.");
      const id = crypto.randomUUID();
      let photo_path: string | null = null;
      if (c.photo_path) {
        const to = `${id}/${Date.now()}.jpg`;
        const cp = await supabase.storage.from("card-photos").copy(c.photo_path, to);
        if (!cp.error) photo_path = to;
      }
      const data = { ...normalizeCard(c.data), cardNumber: formatCardNumber(n, total), name: `${c.data.name} (Kopie)` };
      const { error } = await supabase.from("cards").insert({ id, number: n, data, photo_path });
      if (error) throw new Error(error.message);
      setMsg({ kind: "ok", text: `Dupliziert als Nummer ${n}.` });
      await load();
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Duplizieren fehlgeschlagen." });
    } finally {
      setBusy(null);
    }
  }

  async function remove(c: CardRow) {
    if (!window.confirm(`Karte „${c.data.name || c.number}“ wirklich löschen?`)) return;
    setBusy(c.id);
    setMsg(null);
    const { data, error } = await supabase.from("cards").delete().eq("id", c.id).select("id");
    if (error || !data?.length) {
      setMsg({ kind: "err", text: error?.message ?? "Keine Berechtigung zum Löschen." });
    } else {
      if (c.photo_path) await supabase.storage.from("card-photos").remove([c.photo_path]);
      setMsg({ kind: "ok", text: "Karte gelöscht." });
      await load();
    }
    setBusy(null);
  }

  async function saveTotal() {
    const n = parseInt(totalDraft, 10);
    if (!n || n < 1 || n > 999) return setMsg({ kind: "err", text: "Gesamtzahl muss zwischen 1 und 999 liegen." });
    const err = await saveSetting("series", { total: n });
    if (err) return setMsg({ kind: "err", text: err });
    setTotal(n);
    setMsg({ kind: "ok", text: "Gesamtzahl gespeichert." });
  }

  if (!cards) return <p className="p-4 text-slate-600">Lade …</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase">Karten</h1>
        <span className="text-slate-600">{cards.length} von {total} vorhanden</span>
        <div className="ml-auto flex gap-2" role="tablist" aria-label="Ansicht">
          <button role="tab" aria-selected={view === "grid"} className={view === "grid" ? "btn-primary" : "btn-secondary"} onClick={() => setView("grid")}>Übersicht</button>
          <button role="tab" aria-selected={view === "checklist"} className={view === "checklist" ? "btn-primary" : "btn-secondary"} onClick={() => setView("checklist")}>
            Fehlt noch ({missing.length})
          </button>
          {canEdit && <Link href="/builder" className="btn-primary">Neue Karte</Link>}
        </div>
      </div>

      <div aria-live="polite">{msg && <p className={`rounded-lg p-2 text-sm ${msg.kind === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}</div>

      {view === "grid" ? (
        <>
          <div className="flex flex-wrap gap-3">
            <div className="min-w-[220px] flex-1">
              <label htmlFor="q" className="sr-only">Suche</label>
              <input id="q" type="search" placeholder="Suche nach Name, Fach, Raum …" className="input mt-0" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div>
              <label htmlFor="subject" className="sr-only">Fach</label>
              <select id="subject" className="input mt-0" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">Alle Fächer</option>
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="card-panel text-slate-600">Keine Karten gefunden.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {filtered.map((c) => (
                <li key={c.id} className="card-panel flex flex-col gap-2 p-3">
                  <Link href={`/builder?id=${c.id}`} aria-label={`${c.data.name} bearbeiten`}>
                    <ScaledBox w={CARD_W} h={CARD_H}>
                      <CardView data={c.data} photoUrl={c.photo_path ? urls[c.photo_path] : null} />
                    </ScaledBox>
                  </Link>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">{c.data.name || "Ohne Name"}</span>
                    <span className="shrink-0 text-slate-500">{formatCardNumber(c.number, total)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/builder?id=${c.id}`} className="btn-secondary px-3 py-1">{canEdit ? "Bearbeiten" : "Ansehen"}</Link>
                    {canEdit && <button className="btn-secondary px-3 py-1" disabled={busy === c.id} onClick={() => duplicate(c)}>Duplizieren</button>}
                    {canDelete(c) && <button className="btn-secondary px-3 py-1 text-red-700" disabled={busy === c.id} onClick={() => remove(c)}>Löschen</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <section className="space-y-4">
          <div className="card-panel flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="total">Karten in der Serie</label>
              <input id="total" type="number" min={1} max={999} className="input w-28" value={totalDraft} disabled={!canEdit} onChange={(e) => setTotalDraft(e.target.value)} />
            </div>
            {canEdit && <button className="btn-secondary" onClick={saveTotal}>Speichern</button>}
            <p className="text-sm text-slate-700">
              {missing.length === 0 ? "Die Serie ist vollständig." : <>Es fehlen noch <strong>{missing.length}</strong>: {missing.join(", ")}</>}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
              const c = byNumber.get(n);
              return (
                <li key={n}>
                  {c ? (
                    <Link href={`/builder?id=${c.id}`} className="flex h-full items-center gap-2 rounded-lg border border-green-300 bg-green-50 p-2 text-sm">
                      <span aria-hidden>✓</span>
                      <span className="font-semibold">{String(n).padStart(3, "0")}</span>
                      <span className="truncate">{c.data.name}</span>
                    </Link>
                  ) : canEdit ? (
                    <Link href={`/builder?number=${n}`} className="flex h-full items-center gap-2 rounded-lg border border-dashed border-red-300 bg-red-50 p-2 text-sm text-red-800">
                      <span aria-hidden>✗</span>
                      <span className="font-semibold">{String(n).padStart(3, "0")}</span>
                      <span>fehlt noch</span>
                    </Link>
                  ) : (
                    <div className="flex h-full items-center gap-2 rounded-lg border border-dashed border-red-300 bg-red-50 p-2 text-sm text-red-800">
                      <span aria-hidden>✗</span>
                      <span className="font-semibold">{String(n).padStart(3, "0")}</span>
                      <span>fehlt noch</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
