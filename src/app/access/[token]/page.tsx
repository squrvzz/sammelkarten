import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function EditorAccessPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <meta name="referrer" content="no-referrer" />
      <form method="post" action={`/api/editor-access/${encodeURIComponent(token)}`} className="card-panel w-full max-w-md space-y-4 p-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide">Editor-Zugang</h1>
          <p className="mt-2 text-sm text-slate-600">
            Dieser Link gewährt Editor-Zugriff auf die Website. Teile ihn nur mit Personen, die du dazu berechtigen möchtest.
          </p>
        </div>
        <button className="btn-primary w-full">Ohne Anmeldung fortfahren</button>
      </form>
    </main>
  );
}
