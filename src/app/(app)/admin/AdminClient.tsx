"use client";

import { useState, useTransition } from "react";
import type { Profile, Role } from "@/lib/types";
import { inviteUser, resetPassword, setActive, setRole } from "./actions";

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", editor: "Editor", viewer: "Betrachter" };

function generatePassword() {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(14));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export default function AdminClient({ users, meId, serviceKeyConfigured }: { users: Profile[]; meId: string; serviceKeyConfigured: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRoleState] = useState<Role>("editor");
  const [shown, setShown] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, okText: string, after?: () => void) {
    setMsg(null);
    start(async () => {
      const r = await fn();
      if (r.ok) {
        setMsg({ kind: "ok", text: okText });
        after?.();
      } else setMsg({ kind: "err", text: r.error });
    });
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase">Benutzerverwaltung</h1>

      {!serviceKeyConfigured && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          <code>SUPABASE_SERVICE_ROLE_KEY</code> ist nicht gesetzt. Konten anlegen, deaktivieren und Passwörter setzen funktioniert erst, wenn der Key auf dem Server konfiguriert ist.
        </p>
      )}

      <div aria-live="polite">{msg && <p className={`rounded-lg p-2 text-sm ${msg.kind === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}</div>

      <form
        className="card-panel grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_160px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => inviteUser({ email, password, role, displayName: name }), `Konto für ${email} angelegt.`, () => {
            setShown(password);
            setEmail("");
            setName("");
            setPassword("");
          });
        }}
      >
        <h2 className="font-bold sm:col-span-2 lg:col-span-5">Neues Konto einladen</h2>
        <div><label htmlFor="e">E-Mail</label><input id="e" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="n">Anzeigename</label><input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div>
          <label htmlFor="p">Startpasswort (min. 10 Zeichen)</label>
          <div className="flex gap-2">
            <input id="p" required minLength={10} className="input font-mono" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
            <button type="button" className="btn-secondary mt-1" onClick={() => setPassword(generatePassword())}>Erzeugen</button>
          </div>
        </div>
        <div>
          <label htmlFor="r">Rolle</label>
          <select id="r" className="input" value={role} onChange={(e) => setRoleState(e.target.value as Role)}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </div>
        <div className="flex items-end"><button className="btn-primary" disabled={pending || !serviceKeyConfigured}>Konto anlegen</button></div>
        {shown && (
          <p className="text-sm sm:col-span-2 lg:col-span-5">
            Startpasswort (jetzt notieren, es wird nicht noch einmal angezeigt): <code className="rounded bg-slate-100 px-1.5 py-0.5">{shown}</code>
          </p>
        )}
      </form>

      <div className="card-panel overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="p-3">Name</th><th className="p-3">E-Mail</th><th className="p-3">Rolle</th><th className="p-3">Status</th><th className="p-3">Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === meId;
              return (
                <tr key={u.id} className="border-b border-slate-100 last:border-0">
                  <td className="p-3 font-semibold">{u.display_name || "–"}{self && <span className="ml-2 text-xs text-slate-500">(du)</span>}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3">
                    <select
                      aria-label={`Rolle von ${u.email}`}
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                      value={u.role}
                      disabled={self || pending}
                      onChange={(e) => run(() => setRole(u.id, e.target.value as Role), "Rolle geändert.")}
                    >
                      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  </td>
                  <td className="p-3">{u.active ? <span className="text-green-700">aktiv</span> : <span className="text-red-700">deaktiviert</span>}</td>
                  <td className="flex flex-wrap gap-2 p-3">
                    {!self && (
                      <button className="btn-secondary px-3 py-1" disabled={pending} onClick={() => run(() => setActive(u.id, !u.active), u.active ? "Konto deaktiviert." : "Konto aktiviert.")}>
                        {u.active ? "Deaktivieren" : "Aktivieren"}
                      </button>
                    )}
                    <button
                      className="btn-secondary px-3 py-1"
                      disabled={pending || !serviceKeyConfigured}
                      onClick={() => {
                        const pw = generatePassword();
                        run(() => resetPassword(u.id, pw), `Neues Passwort für ${u.email}: ${pw}`);
                      }}
                    >
                      Passwort zurücksetzen
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
