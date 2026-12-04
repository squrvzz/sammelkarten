"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useCanEdit } from "@/components/ProfileProvider";
import CardView from "@/components/CardView";
import CardBack from "@/components/CardBack";
import ScaledBox from "@/components/ScaledBox";
import { useSignedUrls } from "@/lib/useSignedUrls";
import { CARD_H, CARD_W, defaultPack, formatCardNumber, normalizeCard } from "@/lib/card";
import { downloadBlob } from "@/lib/export";
import { expandPrintCopies } from "@/lib/printCopies";
import type { PrintQueueEntry } from "@/lib/calc";
import { getBleedRect, getCardRect, mirrorIndex, PRINT_LAYOUT, transformBackPointMm } from "@/lib/printLayout";
import type { CardRow, PackData, PackRow, PrinterProfile } from "@/lib/types";

const MAX = 9;
type Job = "duplex" | "fronts" | "backs" | "calibration";
type CardVariant = "normal" | "special";
type PrintItem = { card: CardRow; cardType: CardVariant };

const EMPTY_PROFILE: PrinterProfile = {
  id: "",
  name: "Standard",
  back_offset_x_mm: 0,
  back_offset_y_mm: 0,
  back_scale_percent: 100,
  back_scale_y_percent: 100,
  flip_edge: "long",
  gap_mm: PRINT_LAYOUT.defaultGapMm,
};

export default function SheetsPage() {
  const supabase = useRef(createClient()).current;
  const canEdit = useCanEdit();
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [packs, setPacks] = useState<PackRow[]>([]);
  const [profiles, setProfiles] = useState<PrinterProfile[]>([]);
  const [profile, setProfile] = useState<PrinterProfile>(EMPTY_PROFILE);
  const [packId, setPackId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [copyCounts, setCopyCounts] = useState<Record<string, number>>({});
  const [queueEntries, setQueueEntries] = useState<PrintQueueEntry[] | null>(null);
  const [printVariants, setPrintVariants] = useState<Record<string, CardVariant>>({});
  const [q, setQ] = useState("");
  const [rounded, setRounded] = useState(false);
  const [marks, setMarks] = useState(true);
  const [withBack, setWithBack] = useState(true);
  const [side, setSide] = useState<"front" | "back" | "through">("front");
  const [busy, setBusy] = useState<Job | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("queue") !== "1") return;
    try {
      const saved = localStorage.getItem("lk-print-queue");
      const parsed: unknown = saved ? JSON.parse(saved) : null;
      if (!Array.isArray(parsed)) {
        setMsg({ kind: "err", text: "Druckwarteschlange fehlt oder ist ungültig." });
        return;
      }
      if (parsed.every((item) => typeof item === "string")) {
        setQueueEntries(parsed.map((cardId) => ({ cardId })));
        return;
      }
      if (parsed.some((item) =>
        !item
        || typeof item !== "object"
        || !("cardId" in item)
        || !("cardType" in item)
        || typeof item.cardId !== "string"
        || (item.cardType !== "normal" && item.cardType !== "special")
      )) {
        setMsg({ kind: "err", text: "Druckwarteschlange fehlt oder ist ungültig." });
        return;
      }
      setQueueEntries(parsed as PrintQueueEntry[]);
    } catch (error) {
      setMsg({ kind: "err", text: error instanceof Error ? error.message : "Druckwarteschlange konnte nicht geladen werden." });
    }
  }, []);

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
    supabase.from("printer_profiles").select("*").order("name").then(({ data, error }) => {
      if (error) {
        setMsg({ kind: "err", text: `Druckerprofile konnten nicht geladen werden: ${error.message}` });
        return;
      }
      const list = ((data as PrinterProfile[]) ?? []).map((item) => ({
        ...item,
        back_scale_y_percent: Number.isFinite(item.back_scale_y_percent) ? item.back_scale_y_percent : 100,
      }));
      setProfiles(list);
      if (list[0]) setProfile(list[0]);
    });
  }, [supabase]);

  const urls = useSignedUrls((cards ?? []).map((c) => c.photo_path));
  const byId = useMemo(() => new Map((cards ?? []).map((c) => [c.id, c])), [cards]);
  const selectedCards = selected.map((id) => byId.get(id)).filter(Boolean) as CardRow[];
  const chosen = expandPrintCopies(selectedCards, selected.map((id) => copyCounts[id] ?? 1));
  const selectedCopyTotal = selected.reduce((total, id) => total + (copyCounts[id] ?? 1), 0);
  const queueItems = queueEntries?.map((entry) => {
    const card = byId.get(entry.cardId);
    return card
      ? { card, cardType: printVariants[card.id] ?? entry.cardType ?? card.data.cardType }
      : null;
  }).filter((item): item is PrintItem => item !== null);
  const manualItems: PrintItem[] = chosen.map((card) => ({
    card,
    cardType: printVariants[card.id] ?? card.data.cardType,
  }));
  const exportItems = queueEntries ? queueItems ?? [] : manualItems;
  const previewItems = exportItems.slice(0, MAX);
  const backData: PackData = useMemo(() => {
    const p = packs.find((x) => x.id === packId);
    return { ...defaultPack(), ...(p?.data ?? {}) };
  }, [packs, packId]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (cards ?? []).filter((c) => !n || [c.data.name, c.data.subject, c.data.cardNumber].filter(Boolean).some((s) => s.toLowerCase().includes(n)));
  }, [cards, q]);

  function toggle(id: string) {
    if (queueEntries) {
      localStorage.removeItem("lk-print-queue");
      setQueueEntries(null);
    }
    if (selected.includes(id)) {
      setSelected((current) => current.filter((item) => item !== id));
      setCopyCounts((counts) => {
        const next = { ...counts };
        delete next[id];
        return next;
      });
      return;
    }
    if (selectedCopyTotal >= MAX) return;
    setSelected((current) => current.includes(id) ? current : [...current, id]);
    setCopyCounts((counts) => ({ ...counts, [id]: 1 }));
  }

  function setCopies(id: string, value: number) {
    const otherCopies = selectedCopyTotal - (copyCounts[id] ?? 1);
    const maximum = Math.max(1, MAX - otherCopies);
    const copies = Math.min(maximum, Math.max(1, Math.floor(value) || 1));
    setCopyCounts((current) => ({ ...current, [id]: copies }));
  }

  function removeOneCopy(id: string) {
    const copies = copyCounts[id] ?? 1;
    if (copies <= 1) {
      toggle(id);
      return;
    }
    setCopyCounts((current) => ({ ...current, [id]: copies - 1 }));
  }

  async function run(job: Job) {
    if (!exportItems.length && job !== "calibration") return;
    if (queueEntries && exportItems.length !== queueEntries.length) {
      setMsg({ kind: "err", text: "Mindestens eine Karte aus der Druckwarteschlange ist nicht mehr verfügbar." });
      return;
    }
    setBusy(job);
    setMsg(null);
    try {
      const response = await fetch("/api/print-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: job,
          cardIds: exportItems.map((item) => item.card.id),
          cardTypes: exportItems.map((item) => item.cardType),
          packId,
          profile,
          rounded,
          cropMarks: marks,
        }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "PDF-Erstellung fehlgeschlagen.");
      }
      const filename = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? `lehrerkarten-${job}.pdf`;
      downloadBlob(await response.blob(), filename);
      setMsg({
        kind: "ok",
        text: job === "calibration"
          ? `Kalibrierungs-PDF erstellt: Rückseite X ${profile.back_offset_x_mm >= 0 ? "+" : ""}${profile.back_offset_x_mm} mm, Y ${profile.back_offset_y_mm >= 0 ? "+" : ""}${profile.back_offset_y_mm} mm, Skalierung X ${profile.back_scale_percent} %, Y ${profile.back_scale_y_percent} %.`
          : "Export fertig.",
      });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Export fehlgeschlagen." });
    } finally {
      setBusy(null);
    }
  }

  async function saveProfile() {
    setMsg(null);
    const values = {
      name: profile.name.trim(),
      back_offset_x_mm: profile.back_offset_x_mm,
      back_offset_y_mm: profile.back_offset_y_mm,
      back_scale_percent: profile.back_scale_percent,
      back_scale_y_percent: profile.back_scale_y_percent,
      flip_edge: profile.flip_edge,
      gap_mm: profile.gap_mm,
    };
    if (!values.name) {
      setMsg({ kind: "err", text: "Bitte einen Profilnamen eingeben." });
      return;
    }
    const query = profile.id
      ? supabase.from("printer_profiles").update(values).eq("id", profile.id)
      : supabase.from("printer_profiles").insert(values);
    const { data, error } = await query.select("*").single();
    if (error) {
      setMsg({ kind: "err", text: `Druckerprofil konnte nicht gespeichert werden: ${error.message}` });
      return;
    }
    const saved = data as PrinterProfile;
    setProfiles((list) => [...list.filter((item) => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));
    setProfile(saved);
    setMsg({ kind: "ok", text: "Druckerprofil gespeichert." });
  }

  if (!cards) return <p className="p-4 text-slate-600">Lade …</p>;

  const showBack = side === "back" && withBack;
  const showThrough = side === "through" && withBack;
  const pageCard = (item: PrintItem, index: number, back: boolean) => {
    const { card } = item;
    const slot = back ? mirrorIndex(index, profile.flip_edge) : index;
    const trim = getCardRect(Math.floor(slot / 3), slot % 3, profile.gap_mm);
    const bleed = getBleedRect(Math.floor(slot / 3), slot % 3, profile.gap_mm);
    const scaleX = back ? profile.back_scale_percent / 100 : 1;
    const scaleY = back ? profile.back_scale_y_percent / 100 : 1;
    const widthMm = bleed.widthMm * scaleX;
    const heightMm = bleed.heightMm * scaleY;
    const center = transformBackPointMm(
      trim.xMm + trim.widthMm / 2,
      trim.yMm + trim.heightMm / 2,
      {
        scaleXPercent: back ? profile.back_scale_percent : 100,
        scaleYPercent: back ? profile.back_scale_y_percent : 100,
        offsetXmm: back ? profile.back_offset_x_mm : 0,
        offsetYmm: back ? profile.back_offset_y_mm : 0,
        flipEdge: profile.flip_edge,
      },
    );
    const leftMm = center.xMm - widthMm / 2;
    const topMm = center.yMm - heightMm / 2;
    return (
      <div
        key={`${back ? "back" : "front"}-${index}`}
        className="absolute overflow-hidden"
        style={{
          left: `${leftMm / PRINT_LAYOUT.pageWidthMm * 100}%`,
          top: `${topMm / PRINT_LAYOUT.pageHeightMm * 100}%`,
          width: `${widthMm / PRINT_LAYOUT.pageWidthMm * 100}%`,
          height: `${heightMm / PRINT_LAYOUT.pageHeightMm * 100}%`,
        }}
      >
        <ScaledBox w={CARD_W} h={CARD_H}>
          {back
            ? <CardBack data={backData} rounded={rounded} />
            : <CardView data={{ ...normalizeCard(card.data), cardType: item.cardType }} photoUrl={card.photo_path ? urls[card.photo_path] : null} rounded={rounded} />}
        </ScaledBox>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-extrabold uppercase">Druckbögen</h1>
      <p className="text-sm text-slate-600">
        A4 hochkant, 3 × 3 Karten à 63 × 88 mm, zentriert, 300 dpi, mit dünnen Schnittmarken. Wähle Karten und Kopien, insgesamt bis zu {MAX} pro Bogen.
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        <section className="space-y-3">
          <input type="search" aria-label="Karten suchen" placeholder="Suchen …" className="input mt-0" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="grid max-h-[70vh] gap-2 overflow-auto sm:grid-cols-2">
            {list.map((c) => {
              const on = selected.includes(c.id);
              const full = !on && selectedCopyTotal >= MAX;
              return (
                <li key={c.id}>
                  <div className={`flex items-center gap-3 rounded-lg border p-2 ${on ? "border-brand bg-blue-50" : "border-slate-200 bg-white"} ${full ? "opacity-50" : ""}`}>
                    <input id={`print-card-${c.id}`} type="checkbox" checked={on} disabled={full} onChange={() => toggle(c.id)} className="h-5 w-5" />
                    <label htmlFor={`print-card-${c.id}`} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <span className="font-semibold">{formatCardNumber(c.number, 30).split("/")[0]}</span>
                      <span className="truncate">{c.data.name || "Ohne Name"}</span>
                      <span className="ml-auto truncate text-sm text-slate-500">{c.data.subject}</span>
                    </label>
                    <label className="flex shrink-0 items-center gap-1 text-xs">
                      Druckansicht
                      <select
                        aria-label={`Druckansicht für ${c.data.name || "Karte"}`}
                        className="rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                        value={printVariants[c.id] ?? "source"}
                        onChange={(event) => {
                          const value = event.target.value;
                          setPrintVariants((current) => {
                            const next = { ...current };
                            if (value === "source") delete next[c.id];
                            else next[c.id] = value as CardVariant;
                            return next;
                          });
                        }}
                      >
                        <option value="source">Wie im Builder</option>
                        <option value="normal">Normal</option>
                        <option value="special">Special</option>
                      </select>
                    </label>
                    {on && (
                      <label className="flex shrink-0 items-center gap-1 text-xs">
                        Kopien
                        <input
                          type="number"
                          aria-label={`Kopien für ${c.data.name || "Karte"}`}
                          min={1}
                          max={MAX - (selectedCopyTotal - (copyCounts[c.id] ?? 1))}
                          step={1}
                          value={copyCounts[c.id] ?? 1}
                          onChange={(event) => setCopies(c.id, Number(event.target.value))}
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-sm"
                        />
                      </label>
                    )}
                  </div>
                </li>
              );
            })}
            {list.length === 0 && <li className="text-slate-600">Keine Karten.</li>}
          </ul>
        </section>

        <section className="space-y-3">
          <div className="card-panel space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">Vorschau ({queueEntries ? `${Math.min(queueEntries.length, MAX)}/${queueEntries.length} Warteschlange` : `${chosen.length}/${MAX}`})</h2>
              <div className="flex flex-wrap gap-1" role="tablist" aria-label="Seite">
                <button role="tab" aria-selected={side === "front"} className={`${side === "front" ? "btn-primary" : "btn-secondary"} px-3 py-1`} onClick={() => setSide("front")}>Vorderseite</button>
                <button role="tab" aria-selected={showBack} disabled={!withBack} className={`${showBack ? "btn-primary" : "btn-secondary"} px-3 py-1`} onClick={() => setSide("back")}>Rückseite</button>
                <button role="tab" aria-selected={showThrough} disabled={!withBack} className={`${showThrough ? "btn-primary" : "btn-secondary"} px-3 py-1`} onClick={() => setSide("through")}>Durchlicht</button>
              </div>
              {queueEntries && (
                <button
                  type="button"
                  className="text-sm underline"
                  onClick={() => { localStorage.removeItem("lk-print-queue"); setQueueEntries(null); }}
                >
                  Warteschlange leeren
                </button>
              )}
              {!queueEntries && selected.length > 0 && <button className="text-sm underline" onClick={() => { setSelected([]); setCopyCounts({}); }}>Leeren</button>}
            </div>
            <div
              className="relative mx-auto overflow-hidden border border-slate-300 bg-white shadow-inner"
              style={{ aspectRatio: `${PRINT_LAYOUT.pageWidthMm} / ${PRINT_LAYOUT.pageHeightMm}`, maxWidth: 420 }}
            >
              {(side === "front" || showThrough) && previewItems.map((item, i) => (
                (() => {
                  const { card } = item;
                  const bleed = getBleedRect(Math.floor(i / 3), i % 3, profile.gap_mm);
                  return (
                    <button
                      key={`${card.id}-${item.cardType}-${i}`}
                      type="button"
                      onClick={() => queueEntries ? toggle(card.id) : removeOneCopy(card.id)}
                      className="absolute overflow-hidden"
                      style={{
                        left: `${bleed.xMm / PRINT_LAYOUT.pageWidthMm * 100}%`,
                        top: `${bleed.yMm / PRINT_LAYOUT.pageHeightMm * 100}%`,
                        width: `${bleed.widthMm / PRINT_LAYOUT.pageWidthMm * 100}%`,
                        height: `${bleed.heightMm / PRINT_LAYOUT.pageHeightMm * 100}%`,
                      }}
                      aria-label={`${card.data.name || "Karte"} entfernen`}
                    >
                      <ScaledBox w={CARD_W} h={CARD_H}>
                        <CardView data={{ ...normalizeCard(card.data), cardType: item.cardType }} photoUrl={card.photo_path ? urls[card.photo_path] : null} rounded={rounded} />
                      </ScaledBox>
                    </button>
                  );
                })()
              ))}
              {(showBack || showThrough) && (
                <div
                  className={`absolute inset-0 ${showThrough ? "pointer-events-none opacity-50" : ""}`}
                  style={showThrough ? { transform: profile.flip_edge === "long" ? "scaleX(-1)" : "scaleY(-1)", transformOrigin: "center" } : undefined}
                >
                  {previewItems.map((item, i) => pageCard(item, i, true))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={withBack} onChange={(e) => { setWithBack(e.target.checked); if (!e.target.checked) setSide("front"); }} /> Rückseite für doppelseitigen Druck</label>
            {withBack && (
              <>
                <div>
                  <label htmlFor="back-pack">Rückseite aus Pack</label>
                  <select id="back-pack" className="input" value={packId} onChange={(e) => setPackId(e.target.value)}>
                    {packs.length === 0 && <option value="">Standard (noch kein Pack gespeichert)</option>}
                    {packs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">Serientext, Schulname und Farbe kommen vom Pack und lassen sich unter „Booster“ ändern.</p>
                </div>
                <fieldset className="rounded-lg border border-slate-200 p-3">
                  <legend className="px-1 text-sm font-semibold text-slate-700">Druckerprofil</legend>
                  <label htmlFor="printer-profile">Profil
                    <select
                      id="printer-profile"
                      className="input"
                      value={profile.id}
                      onChange={(e) => setProfile(profiles.find((item) => item.id === e.target.value) ?? EMPTY_PROFILE)}
                    >
                      <option value="">Standard (nicht gespeichert)</option>
                      {profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label htmlFor="printer-profile-name">Profilname
                      <input id="printer-profile-name" className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                    </label>
                    <label htmlFor="flip-edge">Wenden an
                      <select id="flip-edge" className="input" value={profile.flip_edge} onChange={(e) => setProfile({ ...profile, flip_edge: e.target.value as PrinterProfile["flip_edge"] })}>
                        <option value="long">Lange Kante</option>
                        <option value="short">Kurze Kante</option>
                      </select>
                    </label>
                    <div>
                      <label htmlFor="back-offset-x">
                        Rückseitenversatz horizontal: <output>{profile.back_offset_x_mm > 0 ? "+" : ""}{profile.back_offset_x_mm.toFixed(1)} mm</output>
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          id="back-offset-x"
                          className="input w-24"
                          type="number"
                          step="0.1"
                          min={-10}
                          max={10}
                          value={profile.back_offset_x_mm}
                          onChange={(e) => {
                            setProfile({ ...profile, back_offset_x_mm: Number(e.target.value) });
                            setSide("through");
                          }}
                        />
                        <input
                          aria-label="Rückseitenversatz horizontal fein einstellen"
                          className="w-full accent-brand"
                          type="range"
                          step="0.1"
                          min={-10}
                          max={10}
                          value={profile.back_offset_x_mm}
                          onChange={(e) => {
                            setProfile({ ...profile, back_offset_x_mm: Number(e.target.value) });
                            setSide("through");
                          }}
                        />
                      </div>
                      <span className="flex justify-between text-xs text-slate-500"><span>−10 mm</span><span>0</span><span>+10 mm</span></span>
                    </div>
                    <div>
                      <label htmlFor="back-offset-y">
                        Rückseitenversatz vertikal: <output>{profile.back_offset_y_mm > 0 ? "+" : ""}{profile.back_offset_y_mm.toFixed(1)} mm</output>
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          id="back-offset-y"
                          className="input w-24"
                          type="number"
                          step="0.1"
                          min={-10}
                          max={10}
                          value={profile.back_offset_y_mm}
                          onChange={(e) => {
                            setProfile({ ...profile, back_offset_y_mm: Number(e.target.value) });
                            setSide("through");
                          }}
                        />
                        <input
                          aria-label="Rückseitenversatz vertikal fein einstellen"
                          className="w-full accent-brand"
                          type="range"
                          step="0.1"
                          min={-10}
                          max={10}
                          value={profile.back_offset_y_mm}
                          onChange={(e) => {
                            setProfile({ ...profile, back_offset_y_mm: Number(e.target.value) });
                            setSide("through");
                          }}
                        />
                      </div>
                      <span className="flex justify-between text-xs text-slate-500"><span>−10 mm</span><span>0</span><span>+10 mm</span></span>
                    </div>
                    <label htmlFor="back-scale-x">Rückseitige Skalierung horizontal X (%)
                      <input id="back-scale-x" className="input" type="number" step="0.1" min={80} max={120} value={profile.back_scale_percent} onChange={(e) => { setProfile({ ...profile, back_scale_percent: Number(e.target.value) || 100 }); setSide("through"); }} />
                    </label>
                    <label htmlFor="back-scale-y">Rückseitige Skalierung vertikal Y (%)
                      <input id="back-scale-y" className="input" type="number" step="0.1" min={80} max={120} value={profile.back_scale_y_percent} onChange={(e) => { setProfile({ ...profile, back_scale_y_percent: Number(e.target.value) || 100 }); setSide("through"); }} />
                    </label>
                    <label htmlFor="gap-mm">Abstand / Beschnitt (mm)
                      <input id="gap-mm" className="input" type="number" step="0.1" min={0} max={PRINT_LAYOUT.maxGapMm} value={profile.gap_mm} onChange={(e) => setProfile({ ...profile, gap_mm: Number(e.target.value) || 0 })} />
                    </label>
                  </div>
                  {canEdit && <button type="button" className="btn-secondary mt-3" onClick={saveProfile}>Profil speichern</button>}
                  {!canEdit && <p className="mt-2 text-xs text-slate-500">Nur Lesezugriff: Profiländerungen gelten nur für diesen Export.</p>}
                  <p className="mt-2 text-xs font-normal text-slate-500">Versatz und Skalierung verändern nur das Rückseitendruckbild, nicht die Schnittmarken. X- und Y-Skalierung sind unabhängig; die Kalibrierungsseite zeigt je ein 50-mm-Lineal pro Achse. Positive X-/Y-Werte verschieben das Druckbild beim Gegenlicht nach rechts/unten. Raster-Standard: 3 mm.</p>
                </fieldset>
              </>
            )}
            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={marks} onChange={(e) => setMarks(e.target.checked)} /> Schnittmarken</label>
            <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={rounded} onChange={(e) => setRounded(e.target.checked)} /> Abgerundete Kartenecken (sonst bis zum Rand, zum geraden Schneiden)</label>

            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={!exportItems.length || !!busy} onClick={() => run(withBack ? "duplex" : "fronts")}>
                {busy === "duplex" || busy === "fronts" ? "Erzeuge PDF …" : withBack ? "PDF Duplex" : "PDF Vorderseiten"}
              </button>
              <button className="btn-secondary" disabled={!exportItems.length || !!busy} onClick={() => run("fronts")}>{busy === "fronts" ? "Erzeuge PDF …" : "PDF Vorderseiten"}</button>
              {withBack && <button className="btn-secondary" disabled={!exportItems.length || !!busy} onClick={() => run("backs")}>{busy === "backs" ? "Erzeuge PDF …" : "PDF Rückseiten"}</button>}
              <button className="btn-secondary" disabled={!!busy} onClick={() => run("calibration")}>{busy === "calibration" ? "Erzeuge Testseite …" : "Kalibrierungsseite"}</button>
            </div>
            {withBack && (
              <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                Duplexdruck: <strong>Wenden an der {profile.flip_edge === "long" ? "langen" : "kurzen"} Kante</strong>, Papierformat A4, Skalierung 100 % (keine Seitenanpassung). Das PDF enthält Vorder- und Rückseite abwechselnd.
              </p>
            )}
            {queueEntries && <p className="rounded-lg bg-blue-50 p-2 text-sm text-blue-900">Druckwarteschlange geladen: {queueEntries.length} Karten auf {Math.ceil(queueEntries.length / MAX)} Bögen. Vorschau zeigt den ersten Bogen; Export verarbeitet die gesamte Warteschlange.</p>}
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
              <strong>Kalibrieren:</strong> Die Test-PDF hat zwei beschriftete Seiten: Seite 1 ist die Vorderseite, Seite 2 die Rückseite. Doppelseitig bei 100 % ohne Seitenanpassung mit der gewählten Wendekante drucken und das Blatt mit übereinanderliegenden Oberkanten gegen das Licht halten. Die beiden 50-mm-Lineale prüfen X und Y getrennt: miss jedes Lineal und korrigiere dessen Skalierung mit „aktueller Wert × 50 ÷ gemessene Länge“. Stimmen die Kreuze in der Mitte, aber außen nicht, prüfe die passende Achsenskalierung. Sind alle Kreuze gleichmäßig verschoben, X-/Y-Versatz in 0,1-mm-Schritten anpassen. Die Achsen beziehen sich auf die Ansicht gegen das Licht. Dieselben Profilwerte steuern anschließend den Duplexdruck.
            </div>
            <p aria-live="polite" className={`text-sm ${msg?.kind === "err" ? "text-red-700" : "text-green-700"}`}>{msg?.text}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
