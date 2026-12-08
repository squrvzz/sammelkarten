"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useCanEdit } from "@/components/ProfileProvider";
import CardView from "@/components/CardView";
import ScaledBox from "@/components/ScaledBox";
import PhotoCropper from "@/components/PhotoCropper";
import { useSignedUrls } from "@/lib/useSignedUrls";
import { loadSetting } from "@/lib/settings";
import {
  CARD_H,
  CARD_W,
  DEFAULT_TOTAL,
  SUBJECT_SUGGESTIONS,
  clampCost,
  defaultCard,
  formatCardNumber,
  maxCardTextLength,
  normalizeCard,
  parseCardNumber,
} from "@/lib/card";
import { canvasToBlob, downloadBlob, renderCardCanvas, urlToDataUrl } from "@/lib/export";
import type { CardData, CardRow, SeriesSettings } from "@/lib/types";

interface Draft {
  data: CardData;
  photoDataUrl: string | null;
  baseUpdatedAt: string | null;
  savedAt: number;
}

const draftKey = (id: string | null) => `lk-draft:${id ?? "new"}`;

function readDraft(id: string | null): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
function writeDraft(id: string | null, d: Draft) {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(d));
  } catch {
    /* storage full or blocked: autosave is best effort */
  }
}
function clearDraft(id: string | null) {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    /* ignore */
  }
}

async function dataUrlToBlob(u: string) {
  return await (await fetch(u)).blob();
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label>{label}</label>
      {children}
    </div>
  );
}

function FontScaleControl({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id}>{label}: {value}%</label>
      <input
        id={id}
        type="range"
        className="mt-2 w-full accent-brand"
        min={70}
        max={130}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="flex justify-between text-xs text-slate-500"><span>70%</span><span>100%</span><span>130%</span></div>
    </div>
  );
}

export default function BuilderClient() {
  const router = useRouter();
  const params = useSearchParams();
  const canEdit = useCanEdit();
  const supabase = useRef(createClient()).current;

  const idParam = params.get("id");
  const numberParam = params.get("number");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(idParam);
  const [data, setData] = useState<CardData>(defaultCard());
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  /** the photo path currently stored in the database (differs from photoPath while editing) */
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [pending, setPending] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [baseUpdatedAt, setBaseUpdatedAt] = useState<string | null>(null);
  const [total, setTotal] = useState(DEFAULT_TOTAL);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [restored, setRestored] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [exporting, setExporting] = useState(false);
  const loadedRef = useRef(false);
  const previewRef = useRef<HTMLElement>(null);

  const urls = useSignedUrls([photoPath]);
  const photoUrl = pending?.dataUrl ?? (photoPath ? urls[photoPath] : null) ?? null;

  // ------------------------------------------------------------- load
  useEffect(() => {
    let alive = true;
    loadedRef.current = false;
    setLoading(true);
    (async () => {
      const series = await loadSetting<SeriesSettings>("series", { total: DEFAULT_TOTAL });
      if (!alive) return;
      setTotal(series.total);

      let base: CardData;
      let path: string | null = null;
      let updated: string | null = null;

      if (idParam) {
        const { data: row, error } = await supabase.from("cards").select("*").eq("id", idParam).maybeSingle<CardRow>();
        if (!alive) return;
        if (error || !row) {
          setLoadError("Karte nicht gefunden.");
          setLoading(false);
          return;
        }
        base = normalizeCard(row.data);
        path = row.photo_path;
        updated = row.updated_at;
        setCardId(row.id);
      } else {
        const { data: used } = await supabase.from("cards").select("number");
        const taken = new Set((used ?? []).map((r) => r.number as number));
        let n = numberParam ? parseInt(numberParam, 10) : 0;
        if (!n || n < 1) {
          n = 1;
          while (taken.has(n) && n < series.total) n++;
        }
        base = defaultCard(n, series.total);
        setCardId(null);
      }

      const draft = readDraft(idParam);
      const usable = draft && (idParam ? draft.baseUpdatedAt === updated : true);
      if (usable && draft) {
        base = normalizeCard(draft.data);
        if (draft.photoDataUrl) {
          setPending({ blob: await dataUrlToBlob(draft.photoDataUrl), dataUrl: draft.photoDataUrl });
        } else setPending(null);
        setRestored(true);
        setDirty(true);
      } else {
        setPending(null);
        setRestored(false);
        setDirty(false);
      }
      if (!alive) return;
      setData(base);
      setPhotoPath(path);
      setSavedPath(path);
      setBaseUpdatedAt(updated);
      setLoading(false);
      loadedRef.current = true;
    })();
    return () => {
      alive = false;
    };
  }, [idParam, numberParam, supabase]);

  // ------------------------------------------------------------- autosave draft
  useEffect(() => {
    if (!canEdit || !loadedRef.current || !dirty) return;
    const t = setTimeout(
      () => writeDraft(idParam, { data, photoDataUrl: pending?.dataUrl ?? null, baseUpdatedAt, savedAt: Date.now() }),
      800,
    );
    return () => clearTimeout(t);
  }, [data, pending, dirty, canEdit, idParam, baseUpdatedAt]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const patch = useCallback((p: Partial<CardData>) => {
    setData((d) => ({ ...d, ...p }));
    setDirty(true);
    setMsg(null);
  }, []);

  const patchAttack = (i: 0 | 1, p: Partial<CardData["attacks"][0]>) => {
    setData((d) => {
      const attacks = [...d.attacks] as CardData["attacks"];
      attacks[i] = { ...attacks[i], ...p };
      return { ...d, attacks };
    });
    setDirty(true);
    setMsg(null);
  };

  // ------------------------------------------------------------- photo
  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(jpeg|png)$/.test(f.type)) {
      setMsg({ kind: "err", text: "Nur JPEG- oder PNG-Bilder sind erlaubt." });
      return;
    }
    setCropFile(f);
  }

  async function onCropped(blob: Blob) {
    setCropFile(null);
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.onerror = () => rej(r.error);
      r.readAsDataURL(blob);
    });
    setPending({ blob, dataUrl });
    setDirty(true);
    setMsg(null);
  }

  // ------------------------------------------------------------- save
  async function save() {
    setMsg(null);
    if (!data.name.trim()) return setMsg({ kind: "err", text: "Bitte einen Namen eintragen." });
    const number = parseCardNumber(data.cardNumber);
    if (!number) return setMsg({ kind: "err", text: "Kartennummer im Format 001/030 angeben." });

    setSaving(true);
    const id = cardId ?? crypto.randomUUID();
    const prevPath = savedPath;
    let newPath: string | null = null;
    try {
      if (pending) {
        newPath = `${id}/${Date.now()}.jpg`;
        const up = await supabase.storage.from("card-photos").upload(newPath, pending.blob, { contentType: "image/jpeg" });
        if (up.error) throw new Error(`Foto-Upload fehlgeschlagen: ${up.error.message}`);
      }
      const photo_path = newPath ?? photoPath;
      const clean: CardData = { ...data, name: data.name.trim() };

      let row: CardRow | null = null;
      let err: { code?: string; message: string } | null = null;
      if (cardId) {
        const r = await supabase.from("cards").update({ number, data: clean, photo_path }).eq("id", cardId).select().maybeSingle<CardRow>();
        row = r.data;
        err = r.error;
        if (!err && !row) err = { message: "Keine Berechtigung oder Karte existiert nicht mehr." };
      } else {
        const r = await supabase.from("cards").insert({ id, number, data: clean, photo_path }).select().single<CardRow>();
        row = r.data;
        err = r.error;
      }
      if (err || !row) {
        if (newPath) await supabase.storage.from("card-photos").remove([newPath]);
        throw new Error(err?.code === "23505" ? `Die Nummer ${number} ist schon vergeben.` : (err?.message ?? "Speichern fehlgeschlagen."));
      }
      if (prevPath && prevPath !== row.photo_path) await supabase.storage.from("card-photos").remove([prevPath]);

      clearDraft(idParam);
      clearDraft(null);
      setPhotoPath(row.photo_path);
      setSavedPath(row.photo_path);
      setPending(null);
      setBaseUpdatedAt(row.updated_at);
      setData(normalizeCard(row.data));
      setDirty(false);
      setRestored(false);
      setMsg({ kind: "ok", text: "Gespeichert." });
      if (!cardId) {
        setCardId(row.id);
        router.replace(`/builder?id=${row.id}`);
      }
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Speichern fehlgeschlagen." });
    } finally {
      setSaving(false);
    }
  }

  function discardDraft() {
    clearDraft(idParam);
    setDirty(false);
    window.location.reload();
  }

  async function exportPng() {
    setExporting(true);
    try {
      let dataUrl = pending?.dataUrl ?? null;
      const previewImage = previewRef.current?.querySelector("img");
      if (!dataUrl && previewImage?.complete && previewImage.naturalWidth > 0) {
        const source = previewImage.currentSrc || previewImage.src;
        if (source.startsWith("data:")) dataUrl = source;
        else if (!photoPath) dataUrl = await urlToDataUrl(source);
      }
      if (!dataUrl && photoPath) {
        const { data: signedPhoto, error } = await supabase.storage
          .from("card-photos")
          .createSignedUrl(photoPath, 60);
        if (error) throw new Error(`Foto konnte für den PNG-Export nicht geladen werden: ${error.message}`);
        dataUrl = await urlToDataUrl(signedPhoto.signedUrl);
      } else if (!dataUrl && photoUrl) {
        dataUrl = await urlToDataUrl(photoUrl);
      }
      const canvas = await renderCardCanvas(data, dataUrl, 2);
      downloadBlob(await canvasToBlob(canvas), `karte-${(data.cardNumber || "neu").replace("/", "-")}.png`);
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Export fehlgeschlagen." });
    } finally {
      setExporting(false);
    }
  }

  function renumber(text: string) {
    patch({ cardNumber: text });
  }

  if (loading) return <p className="p-4 text-slate-600">Lade …</p>;
  if (loadError) return <p role="alert" className="p-4 text-red-700">{loadError}</p>;

  const ro = !canEdit;
  const numberOk = parseCardNumber(data.cardNumber) !== null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      {/* ------------------------------------------------ form */}
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ro) void save();
        }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-extrabold uppercase">{cardId ? "Karte bearbeiten" : "Neue Karte"}</h1>
          {ro && <span className="rounded bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-800">Nur Lesezugriff</span>}
        </div>

        {restored && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
            <span>Ein nicht gespeicherter Entwurf wurde wiederhergestellt.</span>
            <button type="button" className="btn-secondary px-3 py-1" onClick={discardDraft}>Entwurf verwerfen</button>
          </div>
        )}

        <fieldset disabled={ro} className="space-y-5">
          <p className="text-sm text-slate-600">
            Schrift verkleinern erlaubt mehr Zeichen für Name, Attacken, Schwäche und Resistenz.
          </p>
          <section className="card-panel grid gap-3 sm:grid-cols-2">
            <Field label={`Name * (bis ${maxCardTextLength(40, data.nameFontScalePercent)} Zeichen)`}>
              <input className="input" required maxLength={maxCardTextLength(40, data.nameFontScalePercent)} value={data.name} onChange={(e) => patch({ name: e.target.value })} />
            </Field>
            <FontScaleControl id="name-font-scale" label="Schriftgröße Name" value={data.nameFontScalePercent} onChange={(value) => patch({ nameFontScalePercent: value })} />
            <Field label="Titel"><input className="input" maxLength={30} value={data.title} onChange={(e) => patch({ title: e.target.value })} /></Field>
            <Field label="Ansicht in Builder und Druck">
              <select className="input" value={data.cardType} onChange={(e) => patch({ cardType: e.target.value as CardData["cardType"] })}>
                <option value="normal">Normale Ansicht</option>
                <option value="special">Special-Ansicht</option>
              </select>
            </Field>
            <Field label="Geduld (HP)"><input className="input" type="number" min={0} max={999} value={data.geduld} onChange={(e) => patch({ geduld: Math.max(0, parseInt(e.target.value || "0", 10)) })} /></Field>
            <Field label="Fach (bis 40 Zeichen)">
              <input className="input" list="subjects" maxLength={40} value={data.subject} onChange={(e) => patch({ subject: e.target.value })} />
              <datalist id="subjects">{SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Field label="Klasse / Raum (bis 32 Zeichen)"><input className="input" maxLength={32} value={data.room} onChange={(e) => patch({ room: e.target.value })} /></Field>
            <Field label={`Kartennummer (z. B. ${formatCardNumber(1, total)})`}>
              <input
                className={`input ${numberOk ? "" : "border-red-400"}`}
                value={data.cardNumber}
                inputMode="numeric"
                aria-invalid={!numberOk}
                onChange={(e) => renumber(e.target.value)}
                onBlur={() => {
                  const n = parseCardNumber(data.cardNumber);
                  const t = /\/\s*(\d{1,3})/.exec(data.cardNumber)?.[1];
                  if (n) patch({ cardNumber: formatCardNumber(n, t ? parseInt(t, 10) : total) });
                }}
              />
            </Field>
            <Field label="Zitat" className="sm:col-span-2">
              <textarea className="input" rows={2} maxLength={110} value={data.quote} onChange={(e) => patch({ quote: e.target.value })} />
            </Field>
          </section>

          {([0, 1] as const).map((i) => {
            const a = data.attacks[i];
            return (
              <section key={i} className="card-panel grid gap-3 sm:grid-cols-[1fr_120px]">
                <h2 className="font-bold sm:col-span-2">Attacke {i + 1}</h2>
                <Field label={`Name (bis ${maxCardTextLength(24, i === 0 ? data.attack1FontScalePercent : data.attack2FontScalePercent)} Zeichen)`}>
                  <input
                    className="input"
                    maxLength={maxCardTextLength(24, i === 0 ? data.attack1FontScalePercent : data.attack2FontScalePercent)}
                    value={a.name}
                    onChange={(e) => patchAttack(i, { name: e.target.value })}
                  />
                </Field>
                <Field label="Schaden"><input className="input" maxLength={6} value={a.damage} onChange={(e) => patchAttack(i, { damage: e.target.value })} /></Field>
                <FontScaleControl
                  id={`attack-${i + 1}-font-scale`}
                  label={`Schriftgröße Attacke ${i + 1}`}
                  value={i === 0 ? data.attack1FontScalePercent : data.attack2FontScalePercent}
                  onChange={(value) => patch(i === 0 ? { attack1FontScalePercent: value } : { attack2FontScalePercent: value })}
                />
                <div className="sm:col-span-2">
                  <label>Kosten (Punkte)</label>
                  <div className="mt-1 flex gap-2" role="radiogroup" aria-label={`Kosten Attacke ${i + 1}`}>
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={a.cost === n}
                        onClick={() => patchAttack(i, { cost: clampCost(n) })}
                        className={`rounded-lg border px-4 py-1.5 text-lg ${a.cost === n ? "border-brand bg-brand text-white" : "border-slate-300 bg-white"}`}
                      >
                        {"●".repeat(n)}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            );
          })}

          <section className="card-panel grid gap-3 sm:grid-cols-2">
            <div className="space-y-3">
              <Field label={`Schwäche (bis ${maxCardTextLength(16, data.weaknessFontScalePercent)} Zeichen)`}>
                <input className="input" maxLength={maxCardTextLength(16, data.weaknessFontScalePercent)} value={data.weakness} onChange={(e) => patch({ weakness: e.target.value })} />
              </Field>
              <FontScaleControl id="weakness-font-scale" label="Schriftgröße Schwäche" value={data.weaknessFontScalePercent} onChange={(value) => patch({ weaknessFontScalePercent: value })} />
            </div>
            <div className="space-y-3">
              <Field label={`Resistenz (bis ${maxCardTextLength(16, data.resistanceFontScalePercent)} Zeichen)`}>
                <input className="input" maxLength={maxCardTextLength(16, data.resistanceFontScalePercent)} value={data.resistance} onChange={(e) => patch({ resistance: e.target.value })} />
              </Field>
              <FontScaleControl id="resistance-font-scale" label="Schriftgröße Resistenz" value={data.resistanceFontScalePercent} onChange={(value) => patch({ resistanceFontScalePercent: value })} />
            </div>
          </section>

          <section className="card-panel grid gap-3 sm:grid-cols-2">
            <Field label="Illustrator"><input className="input" maxLength={30} value={data.illustrator} onChange={(e) => patch({ illustrator: e.target.value })} /></Field>
            <div>
              <label htmlFor="accent">Akzentfarbe</label>
              <div className="mt-1 flex items-center gap-2">
                <input id="accent" type="color" className="h-10 w-14 cursor-pointer rounded border border-slate-300" value={data.accent} onChange={(e) => patch({ accent: e.target.value })} />
                <input className="input mt-0" aria-label="Akzentfarbe als Hex-Wert" value={data.accent} maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && patch({ accent: e.target.value })} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="photo">Foto (JPEG oder PNG)</label>
              <input id="photo" type="file" accept="image/jpeg,image/png" className="mt-1 block text-sm" onChange={onPickFile} />
              <p className="mt-1 text-xs text-slate-500">Das Foto wird im Browser zugeschnitten und auf höchstens 800 px verkleinert, bevor es hochgeladen wird.</p>
              {(pending || photoPath) && (
                <button type="button" className="mt-2 text-sm text-red-700 underline" onClick={() => { setPending(null); setPhotoPath(null); setDirty(true); }}>
                  Foto entfernen
                </button>
              )}
            </div>
          </section>
        </fieldset>

        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow backdrop-blur">
          {!ro && <button className="btn-primary" disabled={saving}>{saving ? "Speichern …" : "Speichern"}</button>}
          <button type="button" className="btn-secondary" disabled={exporting} onClick={exportPng}>{exporting ? "Export …" : "Als PNG exportieren"}</button>
          <span aria-live="polite" className="text-sm">
            {msg && <span className={msg.kind === "ok" ? "text-green-700" : "text-red-700"}>{msg.text}</span>}
            {!msg && dirty && !ro && <span className="text-slate-500">Entwurf lokal gesichert, noch nicht gespeichert.</span>}
          </span>
        </div>
      </form>

      {/* ------------------------------------------------ preview */}
      <aside ref={previewRef} className="lg:sticky lg:top-16 lg:self-start">
        <div className="card-panel">
          <ScaledBox w={CARD_W} h={CARD_H}>
            <CardView data={data} photoUrl={photoUrl} />
          </ScaledBox>
        </div>
      </aside>

      {cropFile && <PhotoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={onCropped} />}
    </div>
  );
}
