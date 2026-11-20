"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };

const ROLES: Role[] = ["admin", "editor", "viewer"];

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
