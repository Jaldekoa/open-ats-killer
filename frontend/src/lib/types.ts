import { DEFAULT_SECTION_ORDER, newId, type CVData, type CVLayout, type SectionId, type SkillGroups } from "@open-ats-killer/shared";
import type {
  CertificationItem,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  ProjectItem,
} from "@open-ats-killer/shared";

// Los tipos de datos viven en `shared/` (schemas Zod comunes con el backend).
export type {
  AnalysisResult,
  AnalysisStats,
  CertificationItem,
  CvLang,
  CVData,
  CVLayout,
  EducationItem,
  ExperienceItem,
  FormatSignals,
  Improvement,
  LanguageItem,
  PersonalInfo,
  ProjectItem,
  ScoreBreakdown,
  SectionId,
  Severity,
  SkillGroups,
} from "@open-ats-killer/shared";
export { DEFAULT_SECTION_ORDER, newId };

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
