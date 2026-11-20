// Creates (or promotes) the first admin. Usage:
//   SUPABASE_SERVICE_ROLE_KEY=... NEXT_PUBLIC_SUPABASE_URL=... node scripts/create-admin.mjs you@example.org 'a-long-password' ["Display Name"]
// Reads .env automatically if present.
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const [email, password, displayName] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!email || !password || !url || !key) {
  console.error("Usage: node scripts/create-admin.mjs <email> <password> [name]\nNeeds NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
if (password.length < 10) {
  console.error("Password needs at least 10 characters.");
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

let userId;
const created = await sb.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) {
  if (!/already|registered|exists/i.test(created.error.message)) {
    console.error(created.error.message);
    process.exit(1);
  }
  const { data } = await sb.auth.admin.listUsers({ perPage: 1000 });
  userId = data?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
  if (!userId) {
    console.error("User exists but could not be found.");
    process.exit(1);
  }
  await sb.auth.admin.updateUserById(userId, { password });
} else userId = created.data.user.id;

const { error } = await sb
  .from("profiles")
  .upsert({ id: userId, email, display_name: displayName ?? null, role: "admin", active: true });
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log(`Admin ready: ${email}`);
