import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/types";
import AdminClient from "./AdminClient";

export interface AdminEditorAccessLink {
  id: string;
  label: string;
  created_at: string;
  revoked_at: string | null;
}

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "admin") redirect("/cards");

  const { data: profileRows, error: profileError } = await supabase
    .from("profiles")
    .select("id,email,display_name,role,active,created_at")
    .order("created_at");
  if (profileError) throw new Error(profileError.message);

  const serviceKeyConfigured = !!process.env.SUPABASE_SERVICE_ROLE_KEY;
  let links: AdminEditorAccessLink[] = [];
  let linkedUserIds = new Set<string>();
  if (serviceKeyConfigured) {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("editor_access_links")
      .select("id,user_id,label,created_at,revoked_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    links = (data ?? []).map(({ id, label, created_at, revoked_at }) => ({ id, label, created_at, revoked_at }));
    linkedUserIds = new Set((data ?? []).map((link) => link.user_id));
  }

  const users = ((profileRows as Profile[]) ?? []).filter((profile) => !linkedUserIds.has(profile.id));
  return <AdminClient users={users} links={links} meId={auth.user.id} serviceKeyConfigured={serviceKeyConfigured} />;
}
