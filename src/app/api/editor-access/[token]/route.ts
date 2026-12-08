import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function invalidLink() {
  return new NextResponse(
    "<!doctype html><html lang=\"de\"><meta charset=\"utf-8\"><title>Ungültiger Link</title><p>Dieser Zugangslink ist ungültig oder wurde widerrufen.</p></html>",
    {
      status: 410,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!TOKEN_PATTERN.test(token)) return invalidLink();

  const supabase = await createClient();
  const { data: currentAuth } = await supabase.auth.getUser();
  if (currentAuth.user) {
    return NextResponse.redirect(new URL("/cards", request.url), {
      status: 303,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  }

  try {
    const admin = createAdminClient();
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const { data: accessLink, error: linkError } = await admin
      .from("editor_access_links")
      .select("user_id")
      .eq("token_hash", tokenHash)
      .is("revoked_at", null)
      .maybeSingle();
    if (linkError) throw new Error(linkError.message);
    if (!accessLink) return invalidLink();

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("role,active")
      .eq("id", accessLink.user_id)
      .maybeSingle();
    if (profileError) throw new Error(profileError.message);
    if (!profile || !profile.active || profile.role !== "editor") return invalidLink();

    const { data: authData, error: authError } = await admin.auth.admin.getUserById(accessLink.user_id);
    if (authError || !authData.user?.email || authData.user.banned_until) return invalidLink();

    const { data: magicLink, error: generateError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: authData.user.email,
    });
    if (generateError || !magicLink.properties.hashed_token) {
      throw new Error(generateError?.message ?? "Sitzung konnte nicht erstellt werden.");
    }

    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: magicLink.properties.hashed_token,
      type: "magiclink",
    });
    if (verifyError) throw new Error(verifyError.message);

    return NextResponse.redirect(new URL("/cards", request.url), {
      status: 303,
      headers: {
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    console.error("Editor-Zugangslink konnte nicht eingelöst werden:", error);
    return new NextResponse("Editor-Zugang kann gerade nicht geöffnet werden.", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  }
}
