"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError("E-Mail oder Passwort ist falsch, oder das Konto ist deaktiviert.");
      setBusy(false);
      return;
    }
    router.replace("/cards");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={onSubmit} className="card-panel w-full max-w-sm space-y-4 p-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide">Lehrerkarten Builder</h1>
          <p className="mt-1 text-sm text-slate-600">Anmeldung nur mit Einladung.</p>
        </div>
        <div>
          <label htmlFor="email">E-Mail</label>
          <input id="email" type="email" autoComplete="username" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password">Passwort</label>
          <input id="password" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Anmelden …" : "Anmelden"}</button>
      </form>
    </main>
  );
}
