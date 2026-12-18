import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod/v4";

// The only place that talks to Claude. Server-only: the key never reaches the browser.
// To turn the AI on, set ANTHROPIC_API_KEY in .env.local (see .env.example).

export const AI_MODEL = process.env.AI_MODEL_PRIMARY || "claude-sonnet-5-5";

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** A failure the user can read (Spanish). `status` goes to ai_requests.status. */
export class AiError extends Error {
  constructor(message: string, public status: "not_configured" | "refused" | "error" | "rejected" = "error") {
    super(message);
  }
}

let client: Anthropic | null = null;
function getClient() {
  if (!aiConfigured()) throw new AiError("La IA todavía no está conectada. Falta la API key de Claude.", "not_configured");
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

// Server-side fallback (a declined request is retried on another model inside the same call) exists
// for these model families only.
const supportsFallback = (model: string) => /^claude-(opus|sonnet|fable)-5/.test(model);

export type AiResult<T> = { data: T; model: string; inputTokens: number; outputTokens: number };

/** One structured request: Claude must answer JSON matching `schema`. */
export async function generateJson<S extends z.ZodType>(opts: {
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  schema: S;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<AiResult<z.infer<S>>> {
  const anthropic = getClient();
  const fallback = supportsFallback(AI_MODEL);
  try {
    const res = await anthropic.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: opts.messages,
      output_config: { format: betaZodOutputFormat(opts.schema), effort: opts.effort ?? "low" },
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    if (res.stop_reason === "refusal") throw new AiError("La IA no pudo responder esta pregunta. Intenta escribirla de otra forma.", "refused");
    if (res.stop_reason === "max_tokens" || res.parsed_output == null) throw new AiError("La respuesta de la IA llegó incompleta. Intenta de nuevo.");
    return {
      data: res.parsed_output as z.infer<S>,
      model: res.model,
      inputTokens: res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0),
      outputTokens: res.usage.output_tokens,
    };
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("La API key de Claude no es válida. Revisa ANTHROPIC_API_KEY.", "not_configured");
    if (e instanceof Anthropic.RateLimitError) throw new AiError("La IA está saturada en este momento. Intenta en un minuto.");
    if (e instanceof Anthropic.APIError) throw new AiError(`La IA no respondió (error ${e.status ?? "de red"}). Intenta de nuevo.`);
    throw e;
  }
}
