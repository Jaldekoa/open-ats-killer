import {
  LLMScoreResultSchema,
  type AnalysisResult,
  type AnalysisStats,
  type CVData,
  type FormatSignals,
  type LLMScoreResult,
  type ScoreBreakdown,
} from "@open-ats-killer/shared";
import { ApiError } from "../errors";
import { runJsonPrompt, type LlmContext } from "../llm/context";
import { computeStats, flattenSkills } from "../scoring/stats";

/** Primer nombre del candidato, o «tú» si no hay. */
export function firstName(fullName: string, fallback = "tú"): string {
  return fullName.trim().split(/\s+/)[0] || fallback;
}

const GREETING = /^Hola\s+[^\s,]+/u;

/** El modelo a veces saluda a «María» o a «candidato»: se corrige con el nombre real. */
export function fixGreeting(summary: string, fullName: string): string {
  const first = firstName(fullName, "");
  if (!first || !summary) return summary;
  return summary.replace(GREETING, `Hola ${first}`);
}

export async function scoreCv(
  ctx: LlmContext,
  cv: CVData,
  signals: FormatSignals,
  stats: AnalysisStats,
): Promise<LLMScoreResult> {
  const payload = await runJsonPrompt(
    ctx,
    "score",
    {
      nombre: firstName(cv.personalInfo.nombre),
      cv_json: JSON.stringify(cv),
      signals_json: JSON.stringify(signals),
      words: stats.words,
      pages: stats.pages,
      density: stats.keyword_density,
    },
    "El modelo no devolvió una nota estructurada",
  );
  const parsed = LLMScoreResultSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(502, `El modelo no devolvió una nota estructurada (${parsed.error.issues[0]?.message}).`);
  }
  const result = parsed.data;
  result.summary = fixGreeting(result.summary, cv.personalInfo.nombre);
  return result;
}

export function toBreakdown(r: LLMScoreResult): ScoreBreakdown {
  const { overall, keywords, format, experience, stack, label, summary } = r;
  return { overall, keywords, format, experience, stack, label, summary };
}

/** Nota + estadísticas + skills (lo que antes era `_analyze_structured`). */
export async function analyzeStructured(ctx: LlmContext, cv: CVData, signals: FormatSignals): Promise<AnalysisResult> {
  const stats = computeStats(cv, signals);
  const judged = await scoreCv(ctx, cv, signals, stats);
  const extra = judged.skills_detected.map((s) => s.trim()).filter(Boolean);
  const skills = [...new Set([...flattenSkills(cv), ...extra])];
  return {
    cv,
    score: toBreakdown(judged),
    stats,
    improvements: judged.improvements.slice(0, 10),
    seniority: judged.seniority,
    skills_detected: skills,
    format_signals: signals,
    model: ctx.cfg.model,
  };
}
