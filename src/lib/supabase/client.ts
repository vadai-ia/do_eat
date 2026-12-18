"use client";

import { createBrowserClient } from "@supabase/ssr";

// Browser client. Only used where the server can't help: the auth callback that reads tokens from the URL hash.
// Public vars must be referenced literally so Next inlines them.
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Faltan variables de Supabase (ver .env.example).");
  return createBrowserClient(url, key);
}
