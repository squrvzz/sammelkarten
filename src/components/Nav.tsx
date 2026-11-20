"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useProfile } from "./ProfileProvider";

const ROLE_LABEL = { admin: "Admin", editor: "Editor", viewer: "Betrachter" } as const;

const LINKS = [
  { href: "/cards", label: "Karten" },
  { href: "/builder", label: "Builder" },
  { href: "/sheets", label: "Druckbögen" },
  { href: "/pack", label: "Booster" },
  { href: "/calculator", label: "Kalkulation" },
];

export default function Nav() {
  const path = usePathname();
  const router = useRouter();
  const profile = useProfile();
  const links = profile.role === "admin" ? [...LINKS, { href: "/admin", label: "Admin" }] : LINKS;

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
        <Link href="/cards" className="font-display text-xl font-extrabold uppercase tracking-wide">
          Lehrerkarten
        </Link>
        <nav className="flex flex-wrap gap-1" aria-label="Hauptnavigation">
          {links.map((l) => {
            const active = path === l.href || path.startsWith(l.href + "/");
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${active ? "bg-brand text-white" : "text-slate-700 hover:bg-slate-100"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-slate-600">
            {profile.display_name || profile.email} <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold">{ROLE_LABEL[profile.role]}</span>
          </span>
          <button onClick={logout} className="btn-secondary px-3 py-1.5">Abmelden</button>
        </div>
      </div>
    </header>
  );
}
