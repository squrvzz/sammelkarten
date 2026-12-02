import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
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
    ["Barlow", 400, "barlow/barlow-latin-400-normal.woff2"],
    ["Barlow", 400, "barlow/barlow-latin-400-italic.woff2", "italic"],
    ["Barlow", 500, "barlow/barlow-latin-500-normal.woff2"],
    ["Barlow", 600, "barlow/barlow-latin-600-normal.woff2"],
    ["Barlow", 700, "barlow/barlow-latin-700-normal.woff2"],
    ["Barlow Condensed", 600, "barlow-condensed/barlow-condensed-latin-600-normal.woff2"],
    ["Barlow Condensed", 700, "barlow-condensed/barlow-condensed-latin-700-normal.woff2"],
    ["Barlow Condensed", 800, "barlow-condensed/barlow-condensed-latin-800-normal.woff2"],
  ] as const;
  const faces = await Promise.all(definitions.map(async ([family, weight, file, style = "normal"]) => {
    const bytes = await readFile(join(process.cwd(), "node_modules/@fontsource", file));
    return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};src:url(data:font/woff2;base64,${bytes.toString("base64")}) format("woff2");}`;
  }));
  return faces.join("\n");
}

const jobDirectory = join("/tmp", "sammelkarten-print-jobs");
const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function writePrintJob(job: PrintJob) {
  const id = randomUUID();
  await mkdir(jobDirectory, { recursive: true, mode: 0o700 });
  await writeFile(join(jobDirectory, `${id}.json`), JSON.stringify(job), { flag: "wx", mode: 0o600 });
  return id;
}

export async function readPrintJob(id: string): Promise<PrintJob | null> {
  if (!validId.test(id)) return null;
  try {
    return JSON.parse(await readFile(join(jobDirectory, `${id}.json`), "utf8")) as PrintJob;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function removePrintJob(id: string) {
  if (!validId.test(id)) return;
  try {
    await unlink(join(jobDirectory, `${id}.json`));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
