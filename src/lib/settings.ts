"use client";

import { createClient } from "@/lib/supabase/client";

export async function loadSetting<T extends object>(key: string, fallback: T): Promise<T> {
  const { data } = await createClient().from("settings").select("value").eq("key", key).maybeSingle();
  return { ...fallback, ...((data?.value as Partial<T> | undefined) ?? {}) };
}

export async function saveSetting(key: string, value: object): Promise<string | null> {
  const { error } = await createClient().from("settings").upsert({ key, value }, { onConflict: "key" });
  return error ? error.message : null;
}
