import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardData, PackData, PrinterProfile } from "./types";
import type { FlipEdge } from "./printLayout";

export interface PrintJobCard {
  id: string;
  data: CardData;
  photoUrl: string | null;
}

export interface PrintJobPage {
  side: "front" | "back";
  cards: PrintJobCard[];
  calibration: boolean;
}

export interface PrintJob {
  ownerId: string;
  profile: Omit<PrinterProfile, "id"> & { flip_edge: FlipEdge };
  pack: PackData;
  pages: PrintJobPage[];
  rounded: boolean;
  cropMarks: boolean;
}

export async function readPrintFontFaces() {
  const definitions = [
    ["Barlow", 400, "barlow/files/barlow-latin-400-normal.woff2"],
    ["Barlow", 400, "barlow/files/barlow-latin-400-italic.woff2", "italic"],
    ["Barlow", 500, "barlow/files/barlow-latin-500-normal.woff2"],
    ["Barlow", 600, "barlow/files/barlow-latin-600-normal.woff2"],
    ["Barlow", 700, "barlow/files/barlow-latin-700-normal.woff2"],
    ["Barlow Condensed", 600, "barlow-condensed/files/barlow-condensed-latin-600-normal.woff2"],
    ["Barlow Condensed", 700, "barlow-condensed/files/barlow-condensed-latin-700-normal.woff2"],
    ["Barlow Condensed", 800, "barlow-condensed/files/barlow-condensed-latin-800-normal.woff2"],
  ] as const;
  const faces = await Promise.all(definitions.map(async ([family, weight, file, style = "normal"]) => {
    const bytes = await readFile(join(process.cwd(), "node_modules/@fontsource", file));
    return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};src:url(data:font/woff2;base64,${bytes.toString("base64")}) format("woff2");}`;
  }));
  return faces.join("\n");
}

const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const missingPrintJobsTableMessage =
  "Die Druckauftrags-Tabelle fehlt. Bitte die Supabase-Migration 20261202000001_print_jobs.sql anwenden.";

function printJobsError(message: string, error: { code?: string; message: string }) {
  if (error.code === "42P01" || error.code === "PGRST205") {
    return new Error(missingPrintJobsTableMessage);
  }
  return new Error(`${message}: ${error.message}`);
}

export async function writePrintJob(supabase: SupabaseClient, job: PrintJob) {
  const expiredBefore = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { error: cleanupError } = await supabase
    .from("print_jobs")
    .delete()
    .lt("created_at", expiredBefore);
  if (cleanupError) throw printJobsError("Abgelaufene Druckaufträge konnten nicht entfernt werden", cleanupError);

  const { data, error } = await supabase
    .from("print_jobs")
    .insert({ owner_id: job.ownerId, job })
    .select("id")
    .single();
  if (error) throw printJobsError("Druckauftrag konnte nicht gespeichert werden", error);
  return data.id as string;
}

export async function readPrintJob(supabase: SupabaseClient, id: string): Promise<PrintJob | null> {
  if (!validId.test(id)) return null;
  const { data, error } = await supabase
    .from("print_jobs")
    .select("job")
    .eq("id", id)
    .maybeSingle();
  if (error) throw printJobsError("Druckauftrag konnte nicht geladen werden", error);
  return (data?.job as PrintJob | undefined) ?? null;
}

export async function removePrintJob(supabase: SupabaseClient, id: string) {
  if (!validId.test(id)) return;
  const { error } = await supabase.from("print_jobs").delete().eq("id", id);
  if (error) throw printJobsError("Druckauftrag konnte nicht entfernt werden", error);
}
