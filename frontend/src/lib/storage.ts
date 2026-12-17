import type { LinkedInResult, MatchResult, OfferResult } from "./extraTypes";
import { normalizeCV, type AnalysisResult, type CVData, type CvLang } from "./types";

const DRAFT_KEY = "ats-killer:cv-editor-draft";
const ANALYSIS_KEY = "ats-killer:analysis";
const FOTO_KEY = "ats-killer:foto";
const LANG_KEY = "ats-killer:cv-lang";
const LINKEDIN_KEY = "ats-killer:linkedin";
const MATCH_KEY = "ats-killer:match";
const OFERTA_KEY = "ats-killer:oferta";
const MODEL_KEY = "ats-killer:ollama-model";

export function loadDraft(): CVData | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? normalizeCV(JSON.parse(raw) as CVData) : null;
  } catch {
    return null;
  }
}

export function saveDraft(cv: CVData): void {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(cv));
}

export function loadAnalysis(): AnalysisResult | null {
  try {
    const raw = localStorage.getItem(ANALYSIS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as AnalysisResult;
    if (!data?.cv || !data.score) return null;
    return {
      ...data,
      cv: normalizeCV(data.cv),
      improvements: data.improvements ?? [],
      skills_detected: data.skills_detected ?? [],
    };
  } catch {
    return null;
  }
}

export function saveAnalysis(data: AnalysisResult): void {
  localStorage.setItem(ANALYSIS_KEY, JSON.stringify(data));
  saveDraft(data.cv);
}

export function loadFoto(): string {
  return localStorage.getItem(FOTO_KEY) || "";
}

export function saveFoto(dataUrl: string): void {
  if (dataUrl) localStorage.setItem(FOTO_KEY, dataUrl);
  else localStorage.removeItem(FOTO_KEY);
}

export function loadCvLang(): CvLang {
  return localStorage.getItem(LANG_KEY) === "en" ? "en" : "es";
}

export function saveCvLang(lang: CvLang): void {
  localStorage.setItem(LANG_KEY, lang);
}

function loadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const loadLinkedIn = () => loadJson<LinkedInResult>(LINKEDIN_KEY);
export const saveLinkedIn = (data: LinkedInResult) => localStorage.setItem(LINKEDIN_KEY, JSON.stringify(data));
export const loadMatch = () => loadJson<MatchResult>(MATCH_KEY);
export const saveMatch = (data: MatchResult) => localStorage.setItem(MATCH_KEY, JSON.stringify(data));
export const loadOferta = () => loadJson<OfferResult>(OFERTA_KEY);
export const saveOferta = (data: OfferResult) => localStorage.setItem(OFERTA_KEY, JSON.stringify(data));

export function loadOllamaModel(): string {
  try {
    return localStorage.getItem(MODEL_KEY) || "";
  } catch {
    return "";
  }
}

export function saveOllamaModel(name: string): void {
  const tag = name.trim();
  if (tag) localStorage.setItem(MODEL_KEY, tag);
  else localStorage.removeItem(MODEL_KEY);
}

export function normalizeModelTag(tag: string): string {
  const t = tag.trim();
  return t.endsWith(":latest") ? t.slice(0, -":latest".length) : t;
}

export function modelTagEquals(a: string, b: string): boolean {
  return a === b || normalizeModelTag(a) === normalizeModelTag(b);
}

export function findInstalledModel(tag: string, models: string[]): string | undefined {
  return models.find((m) => modelTagEquals(m, tag));
}

export function clearAll(): void {
  localStorage.removeItem(DRAFT_KEY);
  localStorage.removeItem(ANALYSIS_KEY);
  localStorage.removeItem(FOTO_KEY);
  localStorage.removeItem(LANG_KEY);
  localStorage.removeItem(LINKEDIN_KEY);
  localStorage.removeItem(MATCH_KEY);
  localStorage.removeItem(OFERTA_KEY);
  localStorage.removeItem(MODEL_KEY);
}
