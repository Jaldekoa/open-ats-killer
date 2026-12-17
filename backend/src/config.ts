import { PROVIDER_IDS, isProviderId, type ProviderId } from "@open-ats-killer/shared";

/**
 * Configuración del servidor. No contiene API keys: cada usuario manda la suya
 * en cada petición (ver `llm/request-config.ts`).
 *
 * Se construye a partir de un diccionario de variables para no depender de
 * `process.env`: en Node viene del `.env` de la raíz y en Cloudflare Workers
 * vendría de los bindings del Worker.
 */
export interface Settings {
  port: number;
  /** Proveedores que la UI puede ofrecer. En un despliegue público, quita `ollama`. */
  providers: ProviderId[];
  defaultProvider: ProviderId;
  ollamaBaseUrl: string;
  /** Si `false`, se ignora el host de Ollama que mande el navegador (evita SSRF al desplegar). */
  ollamaAllowCustomUrl: boolean;
  /** Modelo sugerido para Ollama si está descargado. */
  ollamaModel: string;
  ollamaNumCtx: number;
  /** 0 = nota estable. Solo se aplica donde el modelo lo admite. */
  temperature: number;
  /** Tope de tokens de salida para los proveedores en la nube. */
  maxTokens: number;
  maxUploadMb: number;
  maxChars: number;
  corsOrigins: string[];
  /** Tiempo máximo por llamada al modelo (ms). */
  llmTimeoutMs: number;
}

export type EnvVars = Record<string, string | undefined>;

function num(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadSettings(env: EnvVars): Settings {
  const providers = list(env.LLM_PROVIDERS).filter(isProviderId);
  const enabled = providers.length ? providers : [...PROVIDER_IDS];
  const wantedDefault = (env.LLM_DEFAULT_PROVIDER ?? "").trim();
  const defaultProvider =
    isProviderId(wantedDefault) && enabled.includes(wantedDefault)
      ? wantedDefault
      : enabled.includes("ollama")
        ? "ollama"
        : enabled[0];

  const origins = list(env.CORS_ORIGINS);
  return {
    port: num(env.PORT, 8000),
    providers: enabled,
    defaultProvider,
    ollamaBaseUrl: (env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").trim().replace(/\/+$/, ""),
    ollamaAllowCustomUrl: bool(env.OLLAMA_ALLOW_CUSTOM_URL, true),
    ollamaModel: (env.OLLAMA_MODEL || "qwen2.5:7b").trim(),
    // 8192 se queda corto: el prompt de la nota + 8 mejoras trunca el JSON.
    ollamaNumCtx: num(env.OLLAMA_NUM_CTX, 16384),
    temperature: num(env.LLM_TEMPERATURE ?? env.OLLAMA_TEMPERATURE, 0),
    maxTokens: num(env.LLM_MAX_TOKENS, 16000),
    maxUploadMb: num(env.MAX_UPLOAD_MB, 5),
    maxChars: num(env.MAX_CHARS, 14000),
    corsOrigins: origins.length ? origins : ["http://localhost:4321", "http://127.0.0.1:4321"],
    llmTimeoutMs: num(env.LLM_TIMEOUT_MS, 600_000),
  };
}

export function maxUploadBytes(s: Settings): number {
  return s.maxUploadMb * 1024 * 1024;
}
