import { notFound, redirect } from "next/navigation";
import PrintDocument from "@/components/PrintDocument";
import { createClient } from "@/lib/supabase/server";
import { readPrintFontFaces, readPrintJob } from "@/lib/printJobs";

export const dynamic = "force-dynamic";

export default async function PrintDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("id,active")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile?.active) redirect("/login");

  const job = token ? await readPrintJob(supabase, token) : null;
  if (!job || job.ownerId !== auth.user.id) notFound();

  return <PrintDocument job={job} fontFaces={await readPrintFontFaces()} />;
}
