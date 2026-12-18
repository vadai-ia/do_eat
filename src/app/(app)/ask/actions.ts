"use server";

import { refresh } from "next/cache";
import { clientDb } from "../_lib/server";
import { AI_MODEL, AiError, generateJson } from "@/lib/ai/claude";
import { answerSchema, dayFoods, loadFoodData, personaSystemPrompt } from "@/lib/ai/prompts";
import { aiPreflight, consumeQuota, logAiRequest, type Svc } from "@/lib/ai/run";
import { validateAnswer, type Day, type Violation } from "@/lib/food/validate";

export type AskState = { error?: string; left?: number };

const HISTORY = 20; // previous messages sent as context

export async function askPersona(_prev: AskState, fd: FormData): Promise<AskState> {
  const question = String(fd.get("question") ?? "").trim();
  const slug = String(fd.get("persona") ?? "");
  const day = String(fd.get("day") ?? "") as Day;
  if (!question) return { error: "Escribe tu pregunta." };
  if (question.length > 1500) return { error: "Tu pregunta es muy larga (máximo 1500 caracteres)." };
  if (day !== "A" && day !== "B") return { error: "Elige si hoy es Día A o Día B." };

  const { db, user } = await clientDb();
  let svc: Svc | null = null;
  let consumed = false;
  const usage = { model: AI_MODEL as string | null, input: 0, output: 0 };
  try {
    svc = aiPreflight();
    const { data: persona } = await svc.from("personas").select("id, display_name, base_prompt").eq("slug", slug).eq("is_active", true).maybeSingle();
    if (!persona) return { error: "Ese asistente no está disponible." };

    const left = await consumeQuota(db);
    consumed = true;

    const [examples, food, thread] = await Promise.all([
      svc.from("persona_examples").select("title, content").eq("persona_id", persona.id).eq("status", "approved").order("sort_order").order("created_at"),
      loadFoodData(svc),
      getThread(svc, user.id, persona.id),
    ]);
    const { data: past } = await svc.from("chat_messages").select("role, content, rejected")
      .eq("thread_id", thread).order("created_at", { ascending: false }).limit(HISTORY);
    const history = (past ?? []).reverse().filter((m) => !m.rejected).map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

    await svc.from("chat_messages").insert({ thread_id: thread, role: "user", content: question });

    const system = personaSystemPrompt(persona, examples.data ?? [], food, day);
    const { byKey } = dayFoods(food, day);
    let violations: Violation[] = [];
    let answer = "";

    // Generate → validate → one retry with the reasons → reject.
    for (let attempt = 0; attempt < 2; attempt++) {
      const retry = attempt > 0 ? `\n\nTU RESPUESTA ANTERIOR FUE RECHAZADA por: ${violations.map((v) => v.message).join(" ")} Corrígela respetando la lista.` : "";
      const res = await generateJson({ system: system + retry, messages: [...history, { role: "user", content: question }], schema: answerSchema, effort: "low" });
      usage.model = res.model; usage.input += res.inputTokens; usage.output += res.outputTokens;
      answer = res.data.answer;
      violations = validateAnswer({
        day,
        recommendedFoodIds: res.data.recommended_food_keys.map((k) => byKey.get(k.replace(/[[\]\s]/g, ""))?.id ?? `unknown:${k}`),
        warnedTerms: res.data.warned_terms,
        text: answer,
        foods: food.foods,
        rules: food.rules,
      });
      if (violations.length === 0) break;
    }

    const rejected = violations.length > 0;
    await svc.from("chat_messages").insert({ thread_id: thread, role: "assistant", content: answer, rejected, validation: { day, violations } });
    await logAiRequest(svc, { user_id: user.id, feature: "persona_chat", model: usage.model, input_tokens: usage.input, output_tokens: usage.output, status: rejected ? "rejected" : "ok" });
    refresh();
    return { left };
  } catch (e) {
    if (!(e instanceof AiError)) throw e;
    if (svc && consumed) {
      await logAiRequest(svc, { user_id: user.id, feature: "persona_chat", model: usage.model, input_tokens: usage.input, output_tokens: usage.output, status: e.status });
    }
    refresh();
    return { error: e.message };
  }
}

/** One conversation per client and persona. */
async function getThread(svc: Svc, userId: string, personaId: string) {
  const { data } = await svc.from("chat_threads").select("id").eq("user_id", userId).eq("persona_id", personaId).order("created_at").limit(1).maybeSingle();
  if (data) return data.id as string;
  const { data: created, error } = await svc.from("chat_threads").insert({ user_id: userId, persona_id: personaId }).select("id").single();
  if (error) throw new AiError("No se pudo abrir la conversación. Intenta de nuevo.");
  return created.id as string;
}
