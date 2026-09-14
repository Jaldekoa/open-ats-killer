import { loadOllamaModel } from "./storage";
import type { LinkedInResult, MatchResult, OfferResult } from "./extraTypes";
import type { AnalysisResult, CVData, CvLang, FormatSignals, HealthResponse } from "./types";

function payloadCV(cv: CVData): CVData {
  return {
    ...cv,
    personalInfo: { ...cv.personalInfo, foto: "" },
  };
}

function withApiHeaders(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  const model = loadOllamaModel();
  if (model) headers.set("X-Ollama-Model", model);
  return { ...init, headers };
}

function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, withApiHeaders(init));
}

async function readError(res: Response): Promise<string> {
  if (res.status === 504) {
    return "El modelo tardó demasiado. Prueba un modelo más pequeño o vuelve a intentarlo.";
  }
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
      return data.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join(" ");
    }
  } catch {
    /* ignore */
  }
  return `Error ${res.status}`;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await apiFetch("/api/health");
  if (!res.ok) throw new Error(await readError(res));
  const data = (await res.json()) as HealthResponse;
  return { ...data, models: data.models ?? [] };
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
