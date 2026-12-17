import { LLM_HEADERS, PROVIDERS, isProviderId, type LlmConfig } from "@open-ats-killer/shared";
import type { Settings } from "../config";
import { ApiError } from "../errors";

type HeaderGetter = (name: string) => string | undefined;

function normalizeUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Lee la configuración del LLM de las cabeceras de la petición.
 * La API key solo vive en memoria durante la petición: no se registra ni se guarda.
 *
 * Con `requireModel: false` vale para listar modelos (aún no hay uno elegido).
 */
export function readLlmConfig(
  header: HeaderGetter,
  settings: Settings,
  { requireModel = true }: { requireModel?: boolean } = {},
): LlmConfig {
  const rawProvider = (header(LLM_HEADERS.provider) ?? "").trim().toLowerCase() || settings.defaultProvider;
  if (!isProviderId(rawProvider)) {
    throw new ApiError(400, `Proveedor de IA desconocido: «${rawProvider}».`);
  }
  if (!settings.providers.includes(rawProvider)) {
    throw new ApiError(400, `El proveedor ${PROVIDERS[rawProvider].label} no está disponible en este servidor.`);
  }
  const provider = rawProvider;
  const info = PROVIDERS[provider];

  const apiKey = (header(LLM_HEADERS.apiKey) ?? "").trim();
  if (info.needsKey && !apiKey) {
    throw new ApiError(401, `Falta la API key de ${info.label}. Añádela en «Proveedor de IA».`);
  }

  let ollamaUrl = settings.ollamaBaseUrl;
  const customUrl = (header(LLM_HEADERS.ollamaUrl) ?? "").trim();
  if (provider === "ollama" && customUrl && settings.ollamaAllowCustomUrl) {
    const parsed = normalizeUrl(customUrl);
    if (!parsed) throw new ApiError(400, "La dirección de Ollama no es una URL http(s) válida.");
    ollamaUrl = parsed;
  }

  const model = (header(LLM_HEADERS.model) ?? "").trim();
  if (requireModel && !model) {
    throw new ApiError(400, `Elige un modelo de ${info.label} en «Proveedor de IA».`);
  }

  return { provider, model, apiKey: info.needsKey ? apiKey : "", ollamaUrl };
}
