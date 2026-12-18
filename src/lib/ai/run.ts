import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPreviewMode } from "@/lib/supabase/preview";
import { AiError, aiConfigured } from "./claude";

type Db = { rpc: (fn: string) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

/** Checks everything an AI request needs before spending anything. Returns the service client. */
export function aiPreflight() {
  if (isPreviewMode()) throw new AiError("Modo vista previa: conecta Supabase para usar la IA.", "not_configured");
  if (!aiConfigured()) throw new AiError("La IA todavía no está conectada. Falta la API key de Claude.", "not_configured");
  if (!process.env.SUPABASE_SECRET_KEY) throw new AiError("Falta SUPABASE_SECRET_KEY en el servidor para usar la IA.", "not_configured");
  // Service client: reads the private persona prompts/examples and writes chat + logs (no client write policies on purpose).
  return createAdminClient();
}

/** Uses one question of today's limit (enforced in the DB by consume_ai_quota). Returns how many are left. */
export async function consumeQuota(db: Db) {
  const { data, error } = await db.rpc("consume_ai_quota");
  if (error) throw new AiError("No se pudo revisar tu límite de preguntas. Intenta de nuevo.");
  const left = Number(data);
  if (left < 0) throw new AiError("Ya usaste todas tus preguntas de hoy. Mañana se renuevan.", "rejected");
  return left;
}

export type Svc = ReturnType<typeof createAdminClient>;

export async function logAiRequest(svc: Svc, row: {
  user_id: string;
  feature: "persona_chat" | "recipe_request";
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  status: string;
}) {
  await svc.from("ai_requests").insert(row); // best effort: a logging failure never breaks the answer
}
