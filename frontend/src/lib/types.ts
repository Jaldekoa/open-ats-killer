export type Severity = "alta" | "media" | "baja";
export type CvLang = "en" | "es";

export interface PersonalInfo {
  nombre: string;
  cargo: string;
  email: string;
  telefono: string;
  linkedin: string;
  ubicacion: string;
  website: string;
  foto?: string;
}

export interface ExperienceItem {
  id: string;
  empresa: string;
  cargo: string;
  ubicacion: string;
  fechaInicio: string;
  fechaFin: string;
  actual: boolean;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  nombre: string;
  descripcion: string;
  url: string;
}

export interface EducationItem {
  id: string;
  institucion: string;
  titulo: string;
  campo: string;
  fechaInicio: string;
  fechaFin: string;
  logros: string[];
}

export interface SkillGroups {
  languages: string[];
  frameworks: string[];
  databases: string[];
  tools: string[];
  practices: string[];
}

export interface LanguageItem {
  id: string;
  idioma: string;
  nivel: string;
}

export interface CertificationItem {
  id: string;
  nombre: string;
  emisor: string;
  fecha: string;
  url: string;
}

export type SectionId =
  | "resumen"
  | "habilidades"
  | "experiencia"
  | "proyectos"
  | "educacion"
  | "certificados"
  | "idiomas";

export interface CVLayout {
  order: SectionId[];
  hidden: SectionId[];
}

/** Borrador del editor. Compatible con cv-editor-draft de nan.builders + layout/certificados. */
export interface CVData {
  personalInfo: PersonalInfo;
  resumen: string;
  experiencia: ExperienceItem[];
  proyectos: ProjectItem[];
  educacion: EducationItem[];
  habilidades: SkillGroups;
  idiomas: LanguageItem[];
  certificados: CertificationItem[];
  layout: CVLayout;
}

export interface FormatSignals {
  file_type: string;
  page_count: number;
  has_tables: boolean;
  has_images: boolean;
  has_multi_column: boolean;
  char_count: number;
  extraction_quality: "good" | "poor" | "empty";
}

export interface ScoreBreakdown {
  overall: number;
  keywords: number;
  format: number;
  experience: number;
  stack: number;
  label: string;
  summary: string;
}

export interface AnalysisStats {
  words: number;
  pages: number;
  keyword_density: number;
}

export interface Improvement {
  severity: Severity;
  title: string;
  items: string[];
}

export interface AnalysisResult {
  cv: CVData;
  score: ScoreBreakdown;
  stats: AnalysisStats;
  improvements: Improvement[];
  seniority: string;
  skills_detected: string[];
  format_signals: FormatSignals;
  model: string;
}

export interface HealthResponse {
  ok: boolean;
  ollama: boolean;
  model: string;
  default_model: string;
  models: string[];
  ollama_url: string;
  detail: string;
}

export function emptySkills(): SkillGroups {
  return { languages: [], frameworks: [], databases: [], tools: [], practices: [] };
}

export function emptyCV(): CVData {
  return {
    personalInfo: {
      nombre: "",
      cargo: "",
      email: "",
      telefono: "",
      linkedin: "",
      ubicacion: "",
      website: "",
      foto: "",
    },
    resumen: "",
    experiencia: [],
    proyectos: [],
    educacion: [],
    habilidades: emptySkills(),
    idiomas: [],
    certificados: [],
    layout: defaultLayout(),
  };
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyExperience(): ExperienceItem {
  return {
    id: newId("exp"),
    empresa: "",
    cargo: "",
    ubicacion: "",
    fechaInicio: "",
    fechaFin: "",
    actual: false,
    bullets: [""],
  };
}

export function emptyProject(): ProjectItem {
  return { id: newId("proj"), nombre: "", descripcion: "", url: "" };
}

export function emptyEducation(): EducationItem {
  return {
    id: newId("edu"),
    institucion: "",
    titulo: "",
    campo: "",
    fechaInicio: "",
    fechaFin: "",
    logros: [],
  };
}

export function emptyLanguage(): LanguageItem {
  return { id: newId("lang"), idioma: "", nivel: "" };
}

export function emptyCertification(): CertificationItem {
  return { id: newId("cert"), nombre: "", emisor: "", fecha: "", url: "" };
}

export const DEFAULT_SECTION_ORDER: SectionId[] = [
  "resumen",
  "habilidades",
  "experiencia",
  "proyectos",
  "educacion",
  "certificados",
  "idiomas",
];

export function defaultLayout(): CVLayout {
  return { order: [...DEFAULT_SECTION_ORDER], hidden: [] };
}

export function normalizeLayout(layout?: Partial<CVLayout> | null): CVLayout {
  const incoming = layout?.order ?? [];
  const order: SectionId[] = [];
  for (const id of incoming) {
    if (DEFAULT_SECTION_ORDER.includes(id) && !order.includes(id)) order.push(id);
  }
  for (const id of DEFAULT_SECTION_ORDER) {
    if (!order.includes(id)) order.push(id);
  }
  const hidden = (layout?.hidden ?? []).filter((id): id is SectionId => DEFAULT_SECTION_ORDER.includes(id));
  return { order, hidden };
}

export function normalizeCV(raw: CVData): CVData {
  return {
    ...emptyCV(),
    ...raw,
    personalInfo: { ...emptyCV().personalInfo, ...raw.personalInfo },
    habilidades: { ...emptySkills(), ...raw.habilidades },
    certificados: raw.certificados ?? [],
    layout: normalizeLayout(raw.layout),
  };
}

export function isSectionVisible(cv: CVData, id: SectionId): boolean {
  return !normalizeLayout(cv.layout).hidden.includes(id);
}

export function flattenSkills(cv: CVData): string[] {
  const h = cv.habilidades;
  return [...h.languages, ...h.frameworks, ...h.databases, ...h.tools, ...h.practices].filter(Boolean);
}
