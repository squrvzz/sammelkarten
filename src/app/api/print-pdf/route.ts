import { existsSync } from "node:fs";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";
import {
  defaultPack,
  normalizeCard,
  PHOTO_MIN_PRINT_DPI,
} from "@/lib/card";
import { removePrintJob, readPrintFontFaces, writePrintJob, type PrintJob, type PrintJobPage } from "@/lib/printJobs";
import { parseForwardedCookies } from "@/lib/printCookies";
import { resolvePrintRenderOrigin } from "@/lib/printOrigin";
import { PRINT_LAYOUT } from "@/lib/printLayout";
import type { PackData, PrinterProfile } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExportMode = "duplex" | "fronts" | "backs" | "calibration";

const DEFAULT_PROFILE: Omit<PrinterProfile, "id"> = {
  name: "Standard",
  back_offset_x_mm: 0,
  back_offset_y_mm: 0,
  back_scale_percent: 100,
  back_scale_y_percent: 100,
  flip_edge: "long",
  gap_mm: PRINT_LAYOUT.defaultGapMm,
};
const MAX_PRINT_CARDS = 9000;

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function parseProfile(value: unknown): Omit<PrinterProfile, "id"> | null {
  if (!value || typeof value !== "object") return null;
  const profile = value as Partial<PrinterProfile>;
  if (
    typeof profile.name !== "string" ||
    !inRange(profile.back_offset_x_mm, -10, 10) ||
    !inRange(profile.back_offset_y_mm, -10, 10) ||
    !inRange(profile.back_scale_percent, 80, 120) ||
    !inRange(profile.back_scale_y_percent, 80, 120) ||
    !inRange(profile.gap_mm, 0, PRINT_LAYOUT.maxGapMm) ||
    (profile.flip_edge !== "long" && profile.flip_edge !== "short")
  ) return null;
  return {
    name: profile.name,
    back_offset_x_mm: profile.back_offset_x_mm,
    back_offset_y_mm: profile.back_offset_y_mm,
    back_scale_percent: profile.back_scale_percent,
    back_scale_y_percent: profile.back_scale_y_percent,
    flip_edge: profile.flip_edge,
    gap_mm: profile.gap_mm,
  };
}

async function createPdf(url: string, cookieHeader: string) {
  const systemExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    || ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
  const executablePath = systemExecutable || await chromiumBinary.executablePath();
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: systemExecutable ? ["--no-sandbox", "--disable-setuid-sandbox"] : chromiumBinary.args,
  });
  try {
    const context = await browser.newContext();
    const origin = new URL(url).origin;
    const secure = origin.startsWith("https:") || origin.startsWith("http://localhost") || origin.includes("127.0.0.1");
    const cookies = parseForwardedCookies(cookieHeader, origin, secure);
    if (cookies.length) await context.addCookies(cookies);

    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: "networkidle" });
    if (!response?.ok() || !page.url().includes("/print-document")) {
      const status = response?.status();
      console.error("Druckvorlage konnte nicht geladen werden:", {
        status: status ?? null,
        path: new URL(page.url()).pathname,
      });
      throw new Error(`Druckvorlage konnte nicht geladen werden${status ? ` (HTTP ${status})` : ""}.`);
    }
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (image) => image.decode()));
    });
    const lowResolutionPhotos = await page.evaluate(
      (minimumDpi) => Array.from(document.images).filter((image) => {
        const bounds = image.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return false;
        const fit = Math.min(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
        const displayedWidth = image.naturalWidth * fit;
        const displayedHeight = image.naturalHeight * fit;
        const dpiX = image.naturalWidth * 96 / (displayedWidth * 25.4);
        const dpiY = image.naturalHeight * 96 / (displayedHeight * 25.4);
        return dpiX < minimumDpi || dpiY < minimumDpi;
      }).length,
      PHOTO_MIN_PRINT_DPI,
    );
    if (lowResolutionPhotos > 0) {
      throw new Error(
        `${lowResolutionPhotos} Foto(s) haben an ihrer tatsächlichen Druckgröße weniger als ${PHOTO_MIN_PRINT_DPI} dpi. Bitte eine höhere Auflösung verwenden.`,
      );
    }
    return await page.pdf({
      format: "A4",
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: false,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      scale: 1,
    });
  } finally {
    await browser.close();
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Nicht angemeldet." }, { status: 401 });

  let body: {
    mode?: ExportMode;
    cardIds?: string[];
    cardTypes?: unknown;
    packId?: string;
    profile?: unknown;
    rounded?: boolean;
    cropMarks?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  const mode = body.mode;
  if (!mode || !["duplex", "fronts", "backs", "calibration"].includes(mode)) {
    return Response.json({ error: "Ungültiger Exporttyp." }, { status: 400 });
  }
  const profile = body.profile == null ? DEFAULT_PROFILE : parseProfile(body.profile);
  if (!profile) return Response.json({ error: "Ungültiges Druckerprofil." }, { status: 400 });
  const cardIds = body.cardIds ?? [];
  if (!Array.isArray(cardIds) || cardIds.length > MAX_PRINT_CARDS || cardIds.some((id) => typeof id !== "string")) {
    return Response.json({ error: "Ungültige Kartenauswahl." }, { status: 400 });
  }
  const cardTypes = body.cardTypes;
  if (
    cardTypes !== undefined
    && (!Array.isArray(cardTypes)
      || cardTypes.length !== cardIds.length
      || cardTypes.some((type) => type !== "normal" && type !== "special"))
  ) {
    return Response.json({ error: "Ungültige Kartenversion." }, { status: 400 });
  }
  if (mode !== "calibration" && cardIds.length === 0) {
    return Response.json({ error: "Wähle mindestens eine Karte aus." }, { status: 400 });
  }

  let jobId: string | null = null;
  try {
    const uniqueIds = [...new Set(cardIds)];
    let cards: PrintJob["pages"][number]["cards"] = [];
    if (uniqueIds.length) {
      const { data: rows, error } = await supabase.from("cards").select("id,data,photo_path").in("id", uniqueIds);
      if (error) throw new Error(error.message);
      const byId = new Map((rows ?? []).map((row) => [row.id, row]));
      if (byId.size !== uniqueIds.length) {
        return Response.json({ error: "Mindestens eine Karte wurde nicht gefunden." }, { status: 404 });
      }
      const resolved = await Promise.all(uniqueIds.map(async (id) => {
        const row = byId.get(id)!;
        let photoUrl: string | null = null;
        if (row.photo_path) {
          const { data, error: photoError } = await supabase.storage.from("card-photos").createSignedUrl(row.photo_path, 300);
          if (photoError) throw new Error(photoError.message);
          photoUrl = data.signedUrl;
        }
        return { id, data: normalizeCard(row.data), photoUrl };
      }));
      const resolvedById = new Map(resolved.map((card) => [card.id, card]));
      cards = cardIds.map((id, index) => {
        const card = resolvedById.get(id)!;
        const cardType = Array.isArray(cardTypes) ? cardTypes[index] : card.data.cardType;
        return { ...card, data: { ...card.data, cardType } };
      });
    }

    let pack = defaultPack();
    if (body.packId) {
      const { data, error } = await supabase.from("packs").select("data").eq("id", body.packId).maybeSingle();
      if (error) throw new Error(error.message);
      if (data?.data) pack = { ...pack, ...(data.data as Partial<PackData>) };
    }

    let pages: PrintJobPage[];
    if (mode === "calibration") {
      pages = [
        { side: "front", cards: [], calibration: true },
        { side: "back", cards: [], calibration: true },
      ];
    } else {
      const sheets = Array.from({ length: Math.ceil(cards.length / 9) }, (_, index) =>
        cards.slice(index * 9, (index + 1) * 9),
      );
      const fronts = sheets.map((sheet) => ({ side: "front" as const, cards: sheet, calibration: false }));
      const backs = sheets.map((sheet) => ({ side: "back" as const, cards: sheet, calibration: false }));
      pages = mode === "duplex"
        ? sheets.flatMap((_, index) => [fronts[index], backs[index]])
        : mode === "fronts" ? fronts : backs;
    }

    const printJob: PrintJob = {
      ownerId: auth.user.id,
      profile,
      pack,
      pages,
      rounded: !!body.rounded,
      cropMarks: body.cropMarks !== false,
    };
    jobId = await writePrintJob(supabase, printJob);

    const origin = resolvePrintRenderOrigin(
      request.url,
      process.env.PRINT_RENDER_ORIGIN,
      process.env.VERCEL_URL,
    );
    const pdf = await createPdf(`${origin}/print-document?token=${encodeURIComponent(jobId)}`, request.headers.get("cookie") ?? "");
    const filename = mode === "calibration" ? "drucker-kalibrierung.pdf" : `lehrerkarten-${mode}.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Druck-PDF konnte nicht erstellt werden:", error);
    return Response.json({
      error: error instanceof Error ? error.message : "PDF-Erstellung fehlgeschlagen.",
    }, { status: 500 });
  } finally {
    if (jobId) {
      try {
        await removePrintJob(supabase, jobId);
      } catch (error) {
        console.error("Druckauftrag konnte nach dem Export nicht entfernt werden:", error);
      }
    }
  }
}
