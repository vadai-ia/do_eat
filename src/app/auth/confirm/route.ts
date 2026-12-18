import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/auth";

const OTP_TYPES: EmailOtpType[] = ["invite", "recovery", "signup", "magiclink", "email", "email_change"];

// Landing point for every auth email (invite, password reset). Starts the session, then sends the user on.
//  - ?token_hash=…&type=…  (recommended email templates, works on any device; see docs/SUPABASE_SETUP.md)
//  - ?code=…               (PKCE: reset requested from this same browser)
//  - neither               (default invite template puts tokens in the URL #hash, which the server can't see):
//                          hand off to /auth/callback; the browser keeps the #hash across the redirect.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safePath(searchParams.get("next")) ?? "/";
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  if (searchParams.get("error")) return to("/login?aviso=enlace-invalido");

  if (tokenHash || code) {
    const supabase = await createClient();
    const { error } = tokenHash && type && OTP_TYPES.includes(type)
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : { error: new Error("bad link") };
    return to(error ? "/login?aviso=enlace-invalido" : next);
  }

  return to(`/auth/callback?next=${encodeURIComponent(next)}`);
}
