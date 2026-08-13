import { normalizeCV, type AnalysisResult, type CVData, type CvLang } from "./types";

const DRAFT_KEY = "ats-killer:cv-editor-draft";
const ANALYSIS_KEY = "ats-killer:analysis";
const FOTO_KEY = "ats-killer:foto";
const LANG_KEY = "ats-killer:cv-lang";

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

export function clearAll(): void {
  localStorage.removeItem(DRAFT_KEY);
  localStorage.removeItem(ANALYSIS_KEY);
  localStorage.removeItem(FOTO_KEY);
  localStorage.removeItem(LANG_KEY);
}
