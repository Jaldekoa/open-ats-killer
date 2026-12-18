import { LLM_HEADERS, type HealthResponse, type ModelsResponse, type ProviderId } from "@open-ats-killer/shared";
import type { LinkedInResult, MatchResult, OfferResult } from "./extraTypes";
import { llmHeaders } from "./llmSettings";
import type { AnalysisResult, CVData, CvLang, FormatSignals } from "./types";

function payloadCV(cv: CVData): CVData {
  return {
    ...cv,
    personalInfo: { ...cv.personalInfo, foto: "" },
  };
}

/** Añade la configuración del LLM (proveedor, modelo, key, host de Ollama) a la petición. */
function withApiHeaders(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(llmHeaders())) headers.set(name, value);
  return { ...init, headers };
}

function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, withApiHeaders(init));
}

/** En local el fallo típico es no haber arrancado el backend; desplegado, no aplica. */
const UNREACHABLE = import.meta.env.DEV
  ? "No se pudo contactar con la API. ¿Está arrancado el backend (npm run dev)?"
  : "No se pudo contactar con la API. Revisa tu conexión y vuelve a intentarlo.";

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
  } catch {
    /* sin cuerpo JSON (p. ej. el proxy cortó la conexión) */
  }
  if (res.status === 504) {
    return "El modelo tardó demasiado. Prueba un modelo más rápido o vuelve a intentarlo.";
  }
  if (res.status === 502 || res.status === 503) {
    return UNREACHABLE;
  }
  return `Error ${res.status}`;
}

export async function fetchHealth(): Promise<HealthResponse> {
  let res: Response;
  try {
    res = await fetch("/api/health");
  } catch {
    throw new Error(UNREACHABLE);
  }
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

/**
 * Modelos disponibles para una configuración que aún no se ha guardado
 * (la del diálogo «Proveedor de IA»).
 */
export async function fetchModels(draft: {
  provider: ProviderId;
  apiKey?: string;
  ollamaUrl?: string;
}): Promise<ModelsResponse> {
  const headers: Record<string, string> = { [LLM_HEADERS.provider]: draft.provider };
  if (draft.apiKey) headers[LLM_HEADERS.apiKey] = draft.apiKey;
  if (draft.ollamaUrl) headers[LLM_HEADERS.ollamaUrl] = draft.ollamaUrl;
  const res = await fetch("/api/models", { headers });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function analyzeFile(file: File): Promise<AnalysisResult> {
  const body = new FormData();
  body.append("file", file);
  const res = await apiFetch("/api/analyze", { method: "POST", body });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function rescoreCV(cv: CVData, format_signals?: FormatSignals): Promise<AnalysisResult> {
  const res = await apiFetch("/api/score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cv: payloadCV(cv), format_signals }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function analyzeLinkedIn(file: File): Promise<LinkedInResult> {
  const body = new FormData();
  body.append("file", file);
  const res = await apiFetch("/api/linkedin", { method: "POST", body });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function matchCV(cv: CVData, oferta: string): Promise<MatchResult> {
  const res = await apiFetch("/api/match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cv: payloadCV(cv), oferta }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function matchCVForm(fd: FormData): Promise<MatchResult> {
  const res = await apiFetch("/api/match/file", { method: "POST", body: fd });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function analyzeOffer(texto: string, url: string): Promise<OfferResult> {
  const res = await apiFetch("/api/oferta", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texto, url }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function analyzeOfferFile(file: File): Promise<OfferResult> {
  const body = new FormData();
  body.append("file", file);
  const res = await apiFetch("/api/oferta/file", { method: "POST", body });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function translateCV(cv: CVData, target: CvLang): Promise<CVData> {
  const res = await apiFetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cv: payloadCV(cv), target }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}
