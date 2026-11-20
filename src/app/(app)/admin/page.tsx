import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import AdminClient from "./AdminClient";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "admin") redirect("/cards");

  const { data: users } = await supabase
    .from("profiles")
    .select("id,email,display_name,role,active,created_at")
    .order("created_at");

  return <AdminClient users={(users as Profile[]) ?? []} meId={auth.user.id} serviceKeyConfigured={!!process.env.SUPABASE_SERVICE_ROLE_KEY} />;
}
