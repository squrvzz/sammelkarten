import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { ProfileProvider } from "@/components/ProfileProvider";
import Nav from "@/components/Nav";
import SignOutButton from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  // RLS lets every user read exactly their own profile row.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id,email,display_name,role,active,created_at")
    .eq("id", auth.user.id)
    .maybeSingle<Profile>();

  if (!profile || !profile.active) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="card-panel max-w-sm space-y-3 p-6">
          <h1 className="text-xl font-bold">Kein Zugriff</h1>
          <p className="text-sm text-slate-600">
            Dein Konto ist nicht freigeschaltet oder wurde deaktiviert. Bitte wende dich an einen Admin.
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  return (
    <ProfileProvider profile={profile}>
      <Nav />
      <main className="mx-auto max-w-[1500px] p-4">{children}</main>
    </ProfileProvider>
  );
}
