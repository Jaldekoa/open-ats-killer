import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { LlmConfig } from "@open-ats-killer/shared";
import type { Settings } from "../config";
import { ApiError } from "../errors";
import { formatPrompt, loadPrompt, type PromptName, type PromptSource } from "../prompts";
import { createChatModel } from "./chat-model";
import { providerError } from "./errors";
import { invokeJson } from "./json";

/** Todo lo que una cadena necesita para hablar con el modelo en una petición. */
export interface LlmContext {
  cfg: LlmConfig;
  settings: Settings;
  prompts: PromptSource;
  model: BaseChatModel;
}

export function createLlmContext(cfg: LlmConfig, settings: Settings, prompts: PromptSource): LlmContext {
  return { cfg, settings, prompts, model: createChatModel(cfg, settings) };
}

/**
 * Rellena el prompt, llama al modelo y devuelve el JSON.
 * Los fallos del proveedor salen como `ApiError` con un mensaje accionable;
 * si el modelo no devuelve JSON, el error lleva `invalidJsonDetail`.
 */
export async function runJsonPrompt(
  ctx: LlmContext,
  name: PromptName,
  values: Record<string, string | number>,
  invalidJsonDetail: string,
): Promise<Record<string, unknown>> {
  const prompt = await loadPrompt(ctx.prompts, name);
  const messages = [new SystemMessage(prompt.system), new HumanMessage(formatPrompt(prompt.user, values))];
  try {
    return await invokeJson(ctx.model, messages, { timeoutMs: ctx.settings.llmTimeoutMs });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("JSON inválido")) {
      throw new ApiError(502, `${invalidJsonDetail} (${err.message})`, { cause: err });
    }
    throw providerError(err, ctx.cfg);
  }
}
