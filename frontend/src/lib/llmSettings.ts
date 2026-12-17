/**
 * Configuración del proveedor de IA en el navegador.
 *
 * - Proveedor, modelos y host de Ollama: `localStorage` (no son secretos).
 * - API keys: `sessionStorage` por defecto (se borran al cerrar la pestaña);
 *   solo pasan a `localStorage` si el usuario marca «Recordar en este navegador».
 *
 * Nada de esto se guarda en el servidor: viaja en cabeceras en cada petición.
 */
import { LLM_HEADERS, PROVIDER_IDS, isProviderId, type ProviderId } from "@open-ats-killer/shared";

const PREFS_KEY = "ats-killer:llm";
const KEYS_KEY = "ats-killer:llm-keys";
const LEGACY_MODEL_KEY = "ats-killer:ollama-model";

/** Se emite en `window` cuando cambia la configuración. */
export const LLM_CHANGED_EVENT = "ats-killer:llm-changed";
/** Se emite para abrir el diálogo «Proveedor de IA» desde cualquier isla. */
export const OPEN_PROVIDER_EVENT = "ats-killer:open-provider";

export interface LlmPrefs {
  provider: ProviderId | "";
  models: Partial<Record<ProviderId, string>>;
  ollamaUrl: string;
  remember: boolean;
}

type Keys = Partial<Record<ProviderId, string>>;

const EMPTY: LlmPrefs = { provider: "", models: {}, ollamaUrl: "", remember: false };

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function cleanKeys(raw: unknown): Keys {
  const out: Keys = {};
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) if (isProviderId(k) && typeof v === "string" && v) out[k] = v;
  }
  return out;
}

export function loadPrefs(): LlmPrefs {
  if (typeof localStorage === "undefined") return { ...EMPTY };
  const raw = readJson<Partial<LlmPrefs>>(localStorage, PREFS_KEY) ?? {};
  const prefs: LlmPrefs = {
    provider: isProviderId(raw.provider) ? raw.provider : "",
    models: {},
    ollamaUrl: typeof raw.ollamaUrl === "string" ? raw.ollamaUrl : "",
    remember: raw.remember === true,
  };
  for (const id of PROVIDER_IDS) {
    const m = raw.models?.[id];
    if (typeof m === "string" && m) prefs.models[id] = m;
  }
  // Migración: antes solo existía el modelo de Ollama.
  const legacy = localStorage.getItem(LEGACY_MODEL_KEY);
  if (legacy && !prefs.models.ollama) prefs.models.ollama = legacy;
  return prefs;
}

function loadKeys(): Keys {
  if (typeof localStorage === "undefined") return {};
  return {
    ...cleanKeys(readJson(localStorage, KEYS_KEY)),
    ...cleanKeys(readJson(sessionStorage, KEYS_KEY)),
  };
}

export function loadApiKey(provider: ProviderId): string {
  return loadKeys()[provider] ?? "";
}

function notify() {
  window.dispatchEvent(new CustomEvent(LLM_CHANGED_EVENT));
}

export function savePrefs(prefs: LlmPrefs): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  localStorage.removeItem(LEGACY_MODEL_KEY);
  // Si se desmarca «recordar», las keys salen de localStorage y quedan solo en la sesión.
  const keys = loadKeys();
  writeKeys(keys, prefs.remember);
  notify();
}

function writeKeys(keys: Keys, remember: boolean) {
  const json = JSON.stringify(keys);
  sessionStorage.setItem(KEYS_KEY, json);
  if (remember) localStorage.setItem(KEYS_KEY, json);
  else localStorage.removeItem(KEYS_KEY);
}

export function saveApiKey(provider: ProviderId, key: string, remember: boolean): void {
  const keys = loadKeys();
  if (key.trim()) keys[provider] = key.trim();
  else delete keys[provider];
  writeKeys(keys, remember);
  notify();
}

/** Borra todas las keys guardadas (sesión y persistentes). */
export function forgetApiKeys(): void {
  sessionStorage.removeItem(KEYS_KEY);
  localStorage.removeItem(KEYS_KEY);
  notify();
}

/** Cabeceras `X-LLM-*` para la petición actual. */
export function llmHeaders(): Record<string, string> {
  const prefs = loadPrefs();
  const provider = prefs.provider;
  if (!provider) return {};
  const headers: Record<string, string> = { [LLM_HEADERS.provider]: provider };
  const model = prefs.models[provider];
  if (model) headers[LLM_HEADERS.model] = model;
  if (provider === "ollama") {
    if (prefs.ollamaUrl) headers[LLM_HEADERS.ollamaUrl] = prefs.ollamaUrl;
  } else {
    const key = loadApiKey(provider);
    if (key) headers[LLM_HEADERS.apiKey] = key;
  }
  return headers;
}

export function openProviderDialog(): void {
  window.dispatchEvent(new CustomEvent(OPEN_PROVIDER_EVENT));
}
