export const PROVIDER_IDS = ["anthropic", "openai", "google", "ollama"] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === "string" && (PROVIDER_IDS as readonly string[]).includes(value);
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  needsKey: boolean;
  keyUrl?: string;
  keyPlaceholder?: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    id: "anthropic",
    label: "Anthropic (Claude)",
    needsKey: true,
    keyUrl: "https://platform.claude.com/settings/keys",
    keyPlaceholder: "sk-ant-…",
  },
  openai: {
    id: "openai",
    label: "OpenAI (ChatGPT)",
    needsKey: true,
    keyUrl: "https://platform.openai.com/api-keys",
    keyPlaceholder: "sk-…",
  },
  google: {
    id: "google",
    label: "Google (Gemini)",
    needsKey: true,
    keyUrl: "https://aistudio.google.com/apikey",
    keyPlaceholder: "AIza…",
  },
  ollama: {
    id: "ollama",
    label: "Ollama (local)",
    needsKey: false,
  },
};

export const LLM_HEADERS = {
  provider: "X-LLM-Provider",
  model: "X-LLM-Model",
  apiKey: "X-LLM-Key",
  ollamaUrl: "X-Ollama-Url",
} as const;

export interface LlmConfig {
  provider: ProviderId;
  model: string;
  apiKey: string;
  ollamaUrl: string;
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  providers: ProviderId[];
  default_provider: ProviderId;
  ollama_default_url: string;
  ollama_custom_url: boolean;
  max_upload_mb: number;
}

export interface ModelsResponse {
  provider: ProviderId;
  models: string[];
  recommended: string;
}
