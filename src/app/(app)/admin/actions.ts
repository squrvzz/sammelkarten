"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };
type SavedPrintQueueRow = { cardId: string; cardType: "normal" | "special"; copies: number };

const ROLES: Role[] = ["admin", "editor", "viewer"];
const MAX_PRINT_CARDS = 9000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Every action starts here: the caller must be a logged-in, active admin (checked against RLS). */
async function requireAdmin() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Nicht angemeldet.");
  const { data: me } = await supabase.from("profiles").select("role,active").eq("id", auth.user.id).maybeSingle();
  if (!me || !me.active || me.role !== "admin") throw new Error("Nur für Admins.");
  return { supabase, meId: auth.user.id };
}

async function guard(fn: () => Promise<void>): Promise<Result> {
  try {
    await fn();
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Unbekannter Fehler." };
  }
}

function parseSavedPrintQueueRows(value: unknown): SavedPrintQueueRow[] {
  if (!Array.isArray(value) || value.length > MAX_PRINT_CARDS) {
    throw new Error("Ungültige Druckwarteschlange.");
  }
  let total = 0;
  const rows = value.map((row): SavedPrintQueueRow => {
    if (
      !row
      || typeof row !== "object"
      || !("cardId" in row)
      || !("cardType" in row)
      || !("copies" in row)
      || typeof row.cardId !== "string"
      || !UUID_PATTERN.test(row.cardId)
      || (row.cardType !== "normal" && row.cardType !== "special")
      || typeof row.copies !== "number"
      || !Number.isSafeInteger(row.copies)
      || row.copies < 0
      || row.copies > MAX_PRINT_CARDS
    ) {
      throw new Error("Ungültiger Eintrag in der Druckwarteschlange.");
    }
    total += row.copies;
    if (total > MAX_PRINT_CARDS) throw new Error(`Die Druckwarteschlange darf höchstens ${MAX_PRINT_CARDS} Karten enthalten.`);
    return { cardId: row.cardId, cardType: row.cardType, copies: row.copies };
  });
  return rows.filter((row) => row.copies > 0);
}

export async function loadSavedPrintQueue(): Promise<
  { ok: true; rows: SavedPrintQueueRow[] | null } | { ok: false; error: string }
> {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("shared_print_queue")
      .select("entries")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { ok: true, rows: data ? parseSavedPrintQueueRows(data.entries) : null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Druckwarteschlange konnte nicht geladen werden." };
  }
}

export async function saveSavedPrintQueue(input: unknown): Promise<Result> {
  try {
    const { supabase, meId } = await requireAdmin();
    const rows = parseSavedPrintQueueRows(input);
    const cardIds = [...new Set(rows.map((row) => row.cardId))];
    if (cardIds.length) {
      const { data, error } = await supabase.from("cards").select("id").in("id", cardIds);
      if (error) throw new Error(error.message);
      if (data.length !== cardIds.length) throw new Error("Mindestens eine Karte wurde nicht gefunden.");
    }

    const { error } = await supabase
      .from("shared_print_queue")
      .upsert({ id: 1, entries: rows, updated_by: meId }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    revalidatePath("/calculator");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Druckwarteschlange konnte nicht gespeichert werden." };
  }
}

export async function inviteUser(input: { email: string; password: string; role: Role; displayName: string }): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin();
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Ungültige E-Mail-Adresse.");
    if (input.password.length < 10) throw new Error("Das Passwort braucht mindestens 10 Zeichen.");
    if (!ROLES.includes(input.role)) throw new Error("Ungültige Rolle.");

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({ email, password: input.password, email_confirm: true });
    if (error || !data.user) throw new Error(error?.message ?? "Konto konnte nicht angelegt werden.");

    const { error: pErr } = await supabase.from("profiles").insert({
      id: data.user.id,
      email,
      display_name: input.displayName.trim() || null,
      role: input.role,
    });
    if (pErr) {
      await admin.auth.admin.deleteUser(data.user.id); // no half-created account
      throw new Error(pErr.message);
    }
  });
}

export async function setRole(id: string, role: Role): Promise<Result> {
  return guard(async () => {
    const { supabase, meId } = await requireAdmin();
    if (!ROLES.includes(role)) throw new Error("Ungültige Rolle.");
    if (id === meId) throw new Error("Du kannst deine eigene Rolle nicht ändern.");
    const { data, error } = await supabase.from("profiles").update({ role }).eq("id", id).select("id");
    if (error || !data?.length) throw new Error(error?.message ?? "Nicht gefunden.");
  });
}

export async function setActive(id: string, active: boolean): Promise<Result> {
  return guard(async () => {
    const { supabase, meId } = await requireAdmin();
    if (id === meId) throw new Error("Du kannst dich nicht selbst deaktivieren.");
    const { data, error } = await supabase.from("profiles").update({ active }).eq("id", id).select("id");
    if (error || !data?.length) throw new Error(error?.message ?? "Nicht gefunden.");
    // Also block new logins and token refreshes at the auth layer. RLS already locks the data immediately.
    const { error: bErr } = await createAdminClient().auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
    if (bErr) throw new Error(bErr.message);
  });
}

export async function resetPassword(id: string, password: string): Promise<Result> {
  return guard(async () => {
    await requireAdmin();
    if (password.length < 10) throw new Error("Das Passwort braucht mindestens 10 Zeichen.");
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (error) throw new Error(error.message);
  });
}

export async function createEditorAccessLink(label: string): Promise<
  { ok: true; token: string } | { ok: false; error: string }
> {
  let userId: string | null = null;
  try {
    const { meId } = await requireAdmin();
    const cleanLabel = label.trim();
    if (!cleanLabel || cleanLabel.length > 80) throw new Error("Der Name muss zwischen 1 und 80 Zeichen lang sein.");

    const admin = createAdminClient();
    const id = randomUUID();
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const email = `editor-link-${id}@links.invalid`;
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password: randomBytes(32).toString("base64url"),
      email_confirm: true,
    });
    if (authError || !authData.user) throw new Error(authError?.message ?? "Editor-Zugang konnte nicht angelegt werden.");
    userId = authData.user.id;

    const { error: profileError } = await admin.from("profiles").insert({
      id: userId,
      email,
      display_name: `Link: ${cleanLabel}`,
      role: "editor",
      active: true,
    });
    if (profileError) throw new Error(profileError.message);

    const { error: linkError } = await admin.from("editor_access_links").insert({
      token_hash: tokenHash,
      label: cleanLabel,
      user_id: userId,
      created_by: meId,
    });
    if (linkError) throw new Error(linkError.message);

    revalidatePath("/admin");
    return { ok: true, token };
  } catch (e) {
    if (userId) {
      const { error } = await createAdminClient().auth.admin.deleteUser(userId);
      if (error) console.error("Temporäres Editor-Konto konnte nicht entfernt werden:", error);
    }
    return { ok: false, error: e instanceof Error ? e.message : "Unbekannter Fehler." };
  }
}

export async function revokeEditorAccessLink(id: string): Promise<Result> {
  return guard(async () => {
    await requireAdmin();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error("Ungültiger Link.");
    }
    const admin = createAdminClient();
    const { data: link, error: findError } = await admin
      .from("editor_access_links")
      .select("id,user_id")
      .eq("id", id)
      .is("revoked_at", null)
      .maybeSingle();
    if (findError || !link) throw new Error(findError?.message ?? "Der Link ist bereits widerrufen oder wurde nicht gefunden.");

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .update({ active: false })
      .eq("id", link.user_id)
      .eq("active", true)
      .select("id")
      .maybeSingle();
    if (profileError || !profile) throw new Error(profileError?.message ?? "Editor-Konto konnte nicht deaktiviert werden.");

    const { error: revokeError } = await admin
      .from("editor_access_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id)
      .is("revoked_at", null);
    if (revokeError) throw new Error(revokeError.message);

    const { error: banError } = await admin.auth.admin.updateUserById(link.user_id, { ban_duration: "876000h" });
    if (banError) throw new Error(banError.message);
  });
}
