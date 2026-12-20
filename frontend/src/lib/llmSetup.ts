import { PROVIDERS, type HealthResponse, type ProviderId } from "@open-ats-killer/shared";
import { fetchHealth, fetchModels } from "./api";
import { loadApiKey, loadPrefs, savePrefs, type LlmPrefs } from "./llmSettings";

const HEALTH_KEY = "ats-killer:health";
let healthPromise: Promise<HealthResponse> | null = null;

export function cachedHealth(): HealthResponse | null {
  try {
    const raw = sessionStorage.getItem(HEALTH_KEY);
    return raw ? (JSON.parse(raw) as HealthResponse) : null;
  } catch {
    return null;
  }
}

export function getHealth(): Promise<HealthResponse> {
  healthPromise ??= fetchHealth()
    .then((h) => {
      try {
        sessionStorage.setItem(HEALTH_KEY, JSON.stringify(h));
      } catch {}
      return h;
    })
    .catch((err) => {
      healthPromise = null;
      throw err;
    });
  return healthPromise;
}

export type Readiness = { ready: true } | { ready: false; reason: string };

export function readiness(prefs: LlmPrefs = loadPrefs()): Readiness {
  const provider = prefs.provider;
  if (!provider) return { ready: false, reason: "Elige un proveedor de IA." };
  const label = PROVIDERS[provider].label;
  if (PROVIDERS[provider].needsKey && !loadApiKey(provider)) {
    return { ready: false, reason: `Añade tu API key de ${label}.` };
  }
  if (!prefs.models[provider]) return { ready: false, reason: `Elige un modelo de ${label}.` };
  return { ready: true };
}

export async function ensureDefaults(): Promise<void> {
  const health = await getHealth();
  const prefs = loadPrefs();
  let provider: ProviderId | "" = prefs.provider;
  let changed = false;
  if (!provider || !health.providers.includes(provider)) {
    provider = health.default_provider;
    prefs.provider = provider;
    changed = true;
  }
  const needsKey = PROVIDERS[provider].needsKey;
  if (!prefs.models[provider] && (!needsKey || loadApiKey(provider))) {
    try {
      const list = await fetchModels({
        provider,
        apiKey: needsKey ? loadApiKey(provider) : undefined,
        ollamaUrl: provider === "ollama" ? prefs.ollamaUrl : undefined,
      });
      if (list.recommended) {
        prefs.models[provider] = list.recommended;
        changed = true;
      }
    } catch {
    }
  }
  if (changed) savePrefs(prefs);
}
