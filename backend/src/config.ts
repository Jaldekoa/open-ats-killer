import { PROVIDER_IDS, isProviderId, type ProviderId } from "@open-ats-killer/shared";

export interface Settings {
  port: number;
  providers: ProviderId[];
  defaultProvider: ProviderId;
  ollamaBaseUrl: string;
  ollamaAllowCustomUrl: boolean;
  ollamaModel: string;
  ollamaNumCtx: number;
  temperature: number;
  maxTokens: number;
  maxUploadMb: number;
  maxChars: number;
  corsOrigins: string[];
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
