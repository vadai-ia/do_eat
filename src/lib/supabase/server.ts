import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import { createPreviewClient, isPreviewMode } from "@/lib/supabase/preview";

// Server Components can't write cookies; the session is refreshed in src/proxy.ts.
export async function createClient() {
  // Read cookies first: it marks the render as request-time, so prerendering never reaches the env check.
  const cookieStore = await cookies();
  if (isPreviewMode()) return createPreviewClient() as unknown as ReturnType<typeof realClient>;
  return realClient(cookieStore);
}

function realClient(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  const env = publicEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: ignored, proxy.ts keeps the session fresh.
        }
      },
    },
  });
}
