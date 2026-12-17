/**
 * Schemas Zod comunes a frontend y backend.
 *
 * El backend los usa para validar lo que devuelve el modelo (con defaults y
 * coerciones tolerantes); el frontend solo importa los tipos inferidos.
 */
import { z } from "zod";

export function newId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2);
  return `${prefix}-${rand.slice(0, 8)}`;
}

// ---------- primitivas tolerantes ----------

/** Texto: null/undefined → "", números → string. */
const str = () =>
  z.preprocess((v) => (v === null || v === undefined ? "" : typeof v === "number" ? String(v) : v), z.string());

/** Lista de textos: string suelto → [string], nulls fuera. */
const strList = () =>
  z.preprocess((v) => {
    if (v === null || v === undefined) return [];
    if (typeof v === "string") return v.trim() ? [v] : [];
    if (Array.isArray(v)) return v.filter((x) => x !== null && x !== undefined).map((x) => String(x));
    return v;
  }, z.array(z.string()));

const bool = () =>
  z.preprocess((v) => {
    if (v === null || v === undefined) return false;
    if (typeof v === "string") return ["true", "1", "si", "sí", "yes"].includes(v.trim().toLowerCase());
    return v;
  }, z.boolean());

/** Nota 0–100. Acepta "72", 72.4 y la redondea/limita. */
const score = () =>
  z.preprocess((v) => {
    const n = typeof v === "string" ? Number.parseFloat(v) : v;
    if (typeof n !== "number" || Number.isNaN(n)) return v;
    return Math.min(100, Math.max(0, Math.round(n)));
  }, z.number().int().min(0).max(100));

const int = (fallback: number) =>
  z.preprocess((v) => {
    if (v === null || v === undefined) return fallback;
    const n = typeof v === "string" ? Number.parseFloat(v) : v;
    return typeof n === "number" && !Number.isNaN(n) ? Math.round(n) : v;
  }, z.number().int());

/** Pone un id si el modelo no lo trajo (como `ensure_id` en Pydantic). */
const ensureId =
  (prefix: string) =>
  <T extends { id: string }>(item: T): T =>
    item.id ? item : { ...item, id: newId(prefix) };

const listOf = <T extends z.ZodType>(item: T) =>
  z.preprocess((v) => (v === null || v === undefined ? [] : v), z.array(item));

const objectOr = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === null || v === undefined ? {} : v), schema);

// ---------- CV ----------

export const PersonalInfoSchema = z.object({
  nombre: str().default(""),
  cargo: str().default(""),
  email: str().default(""),
  telefono: str().default(""),
  linkedin: str().default(""),
  ubicacion: str().default(""),
  website: str().default(""),
  foto: str().default(""),
});

export const ExperienceItemSchema = z
  .object({
    id: str().default(""),
    empresa: str().default(""),
    cargo: str().default(""),
    ubicacion: str().default(""),
    fechaInicio: str().default(""),
    fechaFin: str().default(""),
    actual: bool().default(false),
    bullets: strList(),
  })
  .transform(ensureId("exp"));

export const ProjectItemSchema = z
  .object({
    id: str().default(""),
    nombre: str().default(""),
    descripcion: str().default(""),
    url: str().default(""),
  })
  .transform(ensureId("proj"));

export const EducationItemSchema = z
  .object({
    id: str().default(""),
    institucion: str().default(""),
    titulo: str().default(""),
    campo: str().default(""),
    fechaInicio: str().default(""),
    fechaFin: str().default(""),
    logros: strList(),
  })
  .transform(ensureId("edu"));

export const SkillGroupsSchema = z.object({
  languages: strList(),
  frameworks: strList(),
  databases: strList(),
  tools: strList(),
  practices: strList(),
});

export const LanguageItemSchema = z
  .object({
    id: str().default(""),
    idioma: str().default(""),
    nivel: str().default(""),
  })
  .transform(ensureId("lang"));

export const CertificationItemSchema = z
  .object({
    id: str().default(""),
    nombre: str().default(""),
    emisor: str().default(""),
    fecha: str().default(""),
    url: str().default(""),
  })
  .transform(ensureId("cert"));

export const SECTION_IDS = [
  "resumen",
  "habilidades",
  "experiencia",
  "proyectos",
  "educacion",
  "certificados",
  "idiomas",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

export const DEFAULT_SECTION_ORDER: SectionId[] = [...SECTION_IDS];

const isSectionId = (s: string): s is SectionId => (SECTION_IDS as readonly string[]).includes(s);

const sectionList = (fallback: () => SectionId[]) =>
  z.preprocess((v) => (v === null || v === undefined ? fallback() : v), z.array(z.string())).transform((ids) =>
    ids.filter(isSectionId),
  );

export const CVLayoutSchema = z.object({
  order: sectionList(() => [...DEFAULT_SECTION_ORDER]),
  hidden: sectionList(() => []),
});

/** Borrador del editor. Compatible con cv-editor-draft de nan.builders. */
export const CVDataSchema = z.object({
  personalInfo: objectOr(PersonalInfoSchema),
  resumen: str().default(""),
  experiencia: listOf(ExperienceItemSchema),
  proyectos: listOf(ProjectItemSchema),
  educacion: listOf(EducationItemSchema),
  habilidades: objectOr(SkillGroupsSchema),
  idiomas: listOf(LanguageItemSchema),
  certificados: listOf(CertificationItemSchema),
  layout: objectOr(CVLayoutSchema),
});

// ---------- análisis ----------

export const ExtractionQualitySchema = z.enum(["good", "poor", "empty"]);

export const FormatSignalsSchema = z.object({
  file_type: str().default("unknown"),
  page_count: int(0).default(0),
  has_tables: bool().default(false),
  has_images: bool().default(false),
  has_multi_column: bool().default(false),
  char_count: int(0).default(0),
  extraction_quality: ExtractionQualitySchema.default("good"),
});

export const ScoreBreakdownSchema = z.object({
  overall: score(),
  keywords: score(),
  format: score(),
  experience: score(),
  stack: score(),
  label: str().default(""),
  summary: str().default(""),
});

export const AnalysisStatsSchema = z.object({
  words: int(0).default(0),
  pages: int(1).default(1),
  keyword_density: z.number().default(0),
});

export const SeveritySchema = z.enum(["alta", "media", "baja"]);

const severity = () =>
  z.preprocess((v) => {
    const s = typeof v === "string" ? v.trim().toLowerCase() : "";
    if (["alta", "high", "critical"].includes(s)) return "alta";
    if (["baja", "low"].includes(s)) return "baja";
    return "media";
  }, SeveritySchema);

export const ImprovementSchema = z.object({
  severity: severity().default("media"),
  title: z.string(),
  items: strList(),
});

/** Lo que el modelo devuelve al puntuar (`prompts/score.md`). */
export const LLMScoreResultSchema = ScoreBreakdownSchema.extend({
  seniority: str().default(""),
  improvements: listOf(ImprovementSchema),
  skills_detected: strList(),
});

export const AnalysisResultSchema = z.object({
  cv: CVDataSchema,
  score: ScoreBreakdownSchema,
  stats: AnalysisStatsSchema,
  improvements: z.array(ImprovementSchema).default([]),
  seniority: z.string().default(""),
  skills_detected: z.array(z.string()).default([]),
  format_signals: FormatSignalsSchema,
  model: z.string().default(""),
});

// ---------- peticiones ----------

export const CvLangSchema = z.enum(["en", "es"]);

export const ScoreRequestSchema = z.object({
  cv: CVDataSchema,
  format_signals: FormatSignalsSchema.nullish(),
});

export const TranslateRequestSchema = z.object({
  cv: CVDataSchema,
  target: CvLangSchema,
});

export const MatchRequestSchema = z.object({
  cv: CVDataSchema,
  oferta: z.string(),
});

export const OfferRequestSchema = z.object({
  texto: z.string().default(""),
  url: z.string().default(""),
});

// ---------- LinkedIn / match / oferta ----------

export const LinkedInScoreSchema = z.object({
  overall: score(),
  headline: score(),
  about: score(),
  experience: score(),
  skills: score(),
  visibility: score(),
  label: str().default(""),
  summary: str().default(""),
});

export const LinkedInResultSchema = z.object({
  nombre: str().default(""),
  headline: str().default(""),
  about: str().default(""),
  score: LinkedInScoreSchema,
  improvements: listOf(ImprovementSchema),
  skills_detected: strList(),
  pdf_no_incluye: strList(),
  model: str().default(""),
});

export const MatchResultSchema = z.object({
  overall: score(),
  label: str().default(""),
  summary: str().default(""),
  oferta_titulo: str().default(""),
  keywords_ok: strList(),
  keywords_faltan: strList(),
  fortalezas: strList(),
  gaps: listOf(ImprovementSchema),
  cambios: listOf(ImprovementSchema),
  model: str().default(""),
});

export const OfferResultSchema = z.object({
  titulo: str().default(""),
  empresa: str().default(""),
  worth_score: score(),
  worth_label: str().default(""),
  summary: str().default(""),
  dice: strList(),
  no_dice: strList(),
  green_flags: strList(),
  red_flags: strList(),
  salario: str().default(""),
  modalidad: str().default(""),
  preguntas: strList(),
  model: str().default(""),
});

// ---------- tipos ----------

export type PersonalInfo = z.output<typeof PersonalInfoSchema>;
export type ExperienceItem = z.output<typeof ExperienceItemSchema>;
export type ProjectItem = z.output<typeof ProjectItemSchema>;
export type EducationItem = z.output<typeof EducationItemSchema>;
export type SkillGroups = z.output<typeof SkillGroupsSchema>;
export type LanguageItem = z.output<typeof LanguageItemSchema>;
export type CertificationItem = z.output<typeof CertificationItemSchema>;
export type CVLayout = z.output<typeof CVLayoutSchema>;
export type CVData = z.output<typeof CVDataSchema>;
export type FormatSignals = z.output<typeof FormatSignalsSchema>;
export type ScoreBreakdown = z.output<typeof ScoreBreakdownSchema>;
export type AnalysisStats = z.output<typeof AnalysisStatsSchema>;
export type Severity = z.output<typeof SeveritySchema>;
export type Improvement = z.output<typeof ImprovementSchema>;
export type LLMScoreResult = z.output<typeof LLMScoreResultSchema>;
export type AnalysisResult = z.output<typeof AnalysisResultSchema>;
export type CvLang = z.output<typeof CvLangSchema>;
export type ScoreRequest = z.output<typeof ScoreRequestSchema>;
export type TranslateRequest = z.output<typeof TranslateRequestSchema>;
export type MatchRequest = z.output<typeof MatchRequestSchema>;
export type OfferRequest = z.output<typeof OfferRequestSchema>;
export type LinkedInScore = z.output<typeof LinkedInScoreSchema>;
export type LinkedInResult = z.output<typeof LinkedInResultSchema>;
export type MatchResult = z.output<typeof MatchResultSchema>;
export type OfferResult = z.output<typeof OfferResultSchema>;
