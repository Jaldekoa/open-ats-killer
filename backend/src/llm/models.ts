import { PROVIDERS, type LlmConfig, type ModelsResponse } from "@open-ats-killer/shared";
import type { Settings } from "../config";
import { ApiError } from "../errors";
import { providerError } from "./errors";

const TIMEOUT_MS = 10_000;

async function getJson(url: string, headers: Record<string, string>, cfg: LlmConfig): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw providerError(err, cfg);
  }
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: { message?: string } | string };
      const m = typeof body.error === "string" ? body.error : body.error?.message;
      if (m) message = m;
    } catch {
      /* cuerpo no JSON */
    }
    throw providerError(Object.assign(new Error(message), { status: res.status }), cfg);
  }
  return res.json();
}

export function normalizeOllamaTag(tag: string): string {
  const t = tag.trim();
  return t.endsWith(":latest") ? t.slice(0, -":latest".length) : t;
}

/** Ordena por versión numérica descendente (`gemini-2.5-flash` > `gemini-2.0-flash`). */
function byVersionDesc(a: string, b: string): number {
  const v = (s: string) => Number.parseFloat(/(\d+(?:\.\d+)?)/.exec(s)?.[1] ?? "0");
  return v(b) - v(a);
}

// ---------- por proveedor ----------

async function anthropicModels(cfg: LlmConfig): Promise<ModelsResponse> {
  const body = (await getJson(
    "https://api.anthropic.com/v1/models?limit=1000",
    { "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" },
    cfg,
  )) as { data?: { id: string }[] };
  // La API devuelve primero los más recientes.
  const models = (body.data ?? []).map((m) => m.id).filter(Boolean);
  const recommended = models.find((m) => m.includes("sonnet")) ?? models[0] ?? "";
  return { provider: "anthropic", models, recommended };
}

const OPENAI_CHAT = /^(gpt-|o\d|chatgpt-)/;
const OPENAI_EXCLUDE =
  /(audio|realtime|transcribe|tts|image|search|embedding|instruct|moderation|dall-e|whisper|davinci|babbage|-pro\b)/;

async function openaiModels(cfg: LlmConfig): Promise<ModelsResponse> {
  const body = (await getJson("https://api.openai.com/v1/models", { Authorization: `Bearer ${cfg.apiKey}` }, cfg)) as {
    data?: { id: string; created?: number }[];
  };
  const models = (body.data ?? [])
    .filter((m) => OPENAI_CHAT.test(m.id) && !OPENAI_EXCLUDE.test(m.id))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
    .map((m) => m.id);
  const recommended =
    models.find((m) => /^gpt-[\d.]+-mini$/.test(m)) ?? models.find((m) => /^gpt-[\d.]+$/.test(m)) ?? models[0] ?? "";
  return { provider: "openai", models, recommended };
}

const GEMINI_EXCLUDE = /(embedding|image|tts|aqa|live|audio|robotics|computer-use|native)/;

async function googleModels(cfg: LlmConfig): Promise<ModelsResponse> {
  const body = (await getJson(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    { "x-goog-api-key": cfg.apiKey },
    cfg,
  )) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const models = (body.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""))
    .filter((id) => id.startsWith("gemini") && !GEMINI_EXCLUDE.test(id))
    .sort(byVersionDesc);
  const recommended =
    models.find((m) => /^gemini-[\d.]+-flash$/.test(m)) ??
    models.find((m) => m.includes("flash") && !m.includes("lite")) ??
    models[0] ??
    "";
  return { provider: "google", models, recommended };
}

async function ollamaModels(cfg: LlmConfig, settings: Settings): Promise<ModelsResponse> {
  const body = (await getJson(`${cfg.ollamaUrl}/api/tags`, {}, cfg)) as {
    models?: { name?: string; model?: string }[];
  };
  const models = (body.models ?? []).map((m) => String(m.name || m.model || "")).filter(Boolean);
  const wanted = normalizeOllamaTag(settings.ollamaModel);
  const recommended = models.find((m) => normalizeOllamaTag(m) === wanted) ?? models[0] ?? "";
  return { provider: "ollama", models, recommended };
}

/** Pregunta al proveedor qué modelos hay con esta key (o en este Ollama). */
export async function listModels(cfg: LlmConfig, settings: Settings): Promise<ModelsResponse> {
  const result =
    cfg.provider === "anthropic"
      ? await anthropicModels(cfg)
      : cfg.provider === "openai"
        ? await openaiModels(cfg)
        : cfg.provider === "google"
          ? await googleModels(cfg)
          : await ollamaModels(cfg, settings);
  if (!result.models.length) {
    const detail =
      cfg.provider === "ollama"
        ? `Ollama responde, pero no hay ningún modelo descargado. Ejecuta: ollama pull ${settings.ollamaModel}`
        : `${PROVIDERS[cfg.provider].label} no devolvió ningún modelo de chat para esta key.`;
    throw new ApiError(404, detail);
  }
  return result;
}
