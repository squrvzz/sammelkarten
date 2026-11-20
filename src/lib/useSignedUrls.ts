"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const TTL_S = 3600;
const cache = new Map<string, { url: string; expires: number }>();

/** Signed URLs for the private card-photos bucket, cached per path for most of their lifetime. */
export function useSignedUrls(paths: (string | null | undefined)[]): Record<string, string> {
  const key = useMemo(() => Array.from(new Set(paths.filter(Boolean) as string[])).sort().join("|"), [paths]);
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const wanted = key ? key.split("|") : [];
    const now = Date.now();
    const out: Record<string, string> = {};
    const missing: string[] = [];
    for (const p of wanted) {
      const hit = cache.get(p);
      if (hit && hit.expires > now) out[p] = hit.url;
      else missing.push(p);
    }
    setUrls(out);
    if (!missing.length) return;
    let cancelled = false;
    createClient()
      .storage.from("card-photos")
      .createSignedUrls(missing, TTL_S)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const add: Record<string, string> = {};
        for (const row of data) {
          if (row.path && row.signedUrl) {
            cache.set(row.path, { url: row.signedUrl, expires: Date.now() + (TTL_S - 300) * 1000 });
            add[row.path] = row.signedUrl;
          }
        }
        setUrls((prev) => ({ ...prev, ...add }));
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return urls;
}
