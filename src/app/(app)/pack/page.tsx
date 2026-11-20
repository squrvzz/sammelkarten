"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useCanEdit, useProfile } from "@/components/ProfileProvider";
import PackView from "@/components/PackView";
import ScaledBox from "@/components/ScaledBox";
import { PACK_H, PACK_W, defaultPack } from "@/lib/card";
import { canvasToBlob, canvasToPdfBlob, downloadBlob, renderToCanvas } from "@/lib/export";
import { createElement } from "react";
import type { PackData, PackRow } from "@/lib/types";

// 70 x 100 mm. The view is 700 x 1000 px (10 px = 1 mm); 300 dpi needs 300 / 254 = 1.181x.
const PRINT_RATIO = 300 / 254;

export default function PackPage() {
  const supabase = useRef(createClient()).current;
  const canEdit = useCanEdit();
  const profile = useProfile();

  const [packs, setPacks] = useState<PackRow[] | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [name, setName] = useState("Neues Pack");
  const [data, setData] = useState<PackData>(defaultPack());
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    async (selectId?: string) => {
      const { data: rows, error } = await supabase.from("packs").select("*").order("created_at");
      if (error) setMsg({ kind: "err", text: error.message });
      const list = (rows as PackRow[]) ?? [];
      setPacks(list);
      const pick = list.find((p) => p.id === selectId) ?? (selectId ? undefined : list[0]);
      if (pick) {
        setId(pick.id);
        setName(pick.name);
        setData({ ...defaultPack(), ...pick.data });
      }
    },
    [supabase],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const set = (p: Partial<PackData>) => setData((d) => ({ ...d, ...p }));
  const current = packs?.find((p) => p.id === id);
  const canDelete = !!current && (profile.role === "admin" || (profile.role === "editor" && current.created_by === profile.id));

  async function save() {
    setBusy("save");
    setMsg(null);
    const clean = { ...data, cardCount: Math.max(1, Math.min(99, Math.round(data.cardCount) || 1)) };
    const res = id
      ? await supabase.from("packs").update({ name, data: clean }).eq("id", id).select().maybeSingle<PackRow>()
      : await supabase.from("packs").insert({ name, data: clean }).select().single<PackRow>();
    if (res.error || !res.data) setMsg({ kind: "err", text: res.error?.message ?? "Keine Berechtigung." });
    else {
      setMsg({ kind: "ok", text: "Gespeichert." });
      await load(res.data.id);
    }
    setBusy(null);
  }

  async function remove() {
    if (!id || !window.confirm(`Pack „${name}“ löschen?`)) return;
    const { data: del, error } = await supabase.from("packs").delete().eq("id", id).select("id");
    if (error || !del?.length) return setMsg({ kind: "err", text: error?.message ?? "Keine Berechtigung zum Löschen." });
    setId(null);
    setName("Neues Pack");
    setData(defaultPack());
    await load();
    setMsg({ kind: "ok", text: "Pack gelöscht." });
  }

  async function exportAs(kind: "png" | "pdf") {
    setBusy(kind);
    setMsg(null);
    try {
      const canvas = await renderToCanvas(createElement(PackView, { data }), PACK_W, PACK_H, PRINT_RATIO);
      const base = `pack-${name.replace(/[^\w-]+/g, "_")}`;
      if (kind === "png") downloadBlob(await canvasToBlob(canvas), `${base}.png`);
      else downloadBlob(await canvasToPdfBlob(canvas, 70, 100), `${base}.pdf`);
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Export fehlgeschlagen." });
    }
    setBusy(null);
  }

  if (!packs) return <p className="p-4 text-slate-600">Lade …</p>;
  const ro = !canEdit;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-extrabold uppercase">Booster-Pack</h1>
        <p className="text-sm text-slate-600">Verpackung 70 × 100 mm mit Siegelrändern oben und unten und drei Holo-Karten in der Mitte.</p>

        <div className="card-panel flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="pk">Gespeicherte Packs</label>
            <select
              id="pk"
              className="input"
              value={id ?? ""}
              onChange={(e) => {
                const p = packs.find((x) => x.id === e.target.value);
                if (p) {
                  setId(p.id);
                  setName(p.name);
                  setData({ ...defaultPack(), ...p.data });
                  setMsg(null);
                }
              }}
            >
              {!id && <option value="">(noch nicht gespeichert)</option>}
              {packs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          {canEdit && (
            <button className="btn-secondary" onClick={() => { setId(null); setName("Neues Pack"); setData(defaultPack()); setMsg(null); }}>
              Neues Pack
            </button>
          )}
        </div>

        <fieldset disabled={ro} className="card-panel grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label>Name (nur intern)</label><input className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label>Serientext</label><input className="input" maxLength={18} value={data.series} onChange={(e) => set({ series: e.target.value })} /></div>
          <div><label>Kopfzeile</label><input className="input" maxLength={26} value={data.tagline} onChange={(e) => set({ tagline: e.target.value })} /></div>
          <div className="sm:col-span-2"><label>Schulname</label><input className="input" maxLength={40} value={data.schoolName} onChange={(e) => set({ schoolName: e.target.value })} /></div>
          <div><label>Anzahl Karten im Pack</label><input className="input" type="number" min={1} max={99} value={data.cardCount} onChange={(e) => set({ cardCount: parseInt(e.target.value || "0", 10) })} /></div>
          <div>
            <label htmlFor="pa">Farbe</label>
            <div className="mt-1 flex gap-2">
              <input id="pa" type="color" className="h-10 w-14 rounded border border-slate-300" value={data.accent} onChange={(e) => set({ accent: e.target.value })} />
              <input className="input mt-0" aria-label="Farbe als Hex-Wert" value={data.accent} maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && set({ accent: e.target.value })} />
            </div>
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && <button className="btn-primary" disabled={!!busy} onClick={save}>{busy === "save" ? "Speichern …" : "Speichern"}</button>}
          <button className="btn-secondary" disabled={!!busy} onClick={() => exportAs("png")}>{busy === "png" ? "Export …" : "PNG"}</button>
          <button className="btn-secondary" disabled={!!busy} onClick={() => exportAs("pdf")}>{busy === "pdf" ? "Export …" : "PDF"}</button>
          {canDelete && <button className="btn-secondary text-red-700" onClick={remove}>Löschen</button>}
          <span aria-live="polite" className={`text-sm ${msg?.kind === "err" ? "text-red-700" : "text-green-700"}`}>{msg?.text}</span>
        </div>
      </div>

      <aside className="lg:sticky lg:top-16 lg:self-start">
        <div className="card-panel">
          <ScaledBox w={PACK_W} h={PACK_H}><PackView data={data} /></ScaledBox>
        </div>
      </aside>
    </div>
  );
}
