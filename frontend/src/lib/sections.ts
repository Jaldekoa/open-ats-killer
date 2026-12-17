import type { CvLang, SectionId } from "./types";

export const SECTION_LABELS: Record<CvLang, Record<SectionId, string>> = {
  es: {
    resumen: "Extracto",
    habilidades: "Habilidades",
    experiencia: "Experiencia",
    proyectos: "Proyectos",
    educacion: "Educación",
    certificados: "Certificados",
    idiomas: "Idiomas",
  },
  en: {
    resumen: "Summary",
    habilidades: "Skills",
    experiencia: "Experience",
    proyectos: "Projects",
    educacion: "Education",
    certificados: "Certificates",
    idiomas: "Languages",
  },
};

export const SKILL_LABELS: Record<CvLang, Record<string, string>> = {
  es: {
    languages: "Lenguajes:",
    frameworks: "Frameworks:",
    databases: "Bases de datos:",
    tools: "Tecnologías:",
    practices: "Prácticas:",
  },
  en: {
    languages: "Languages:",
    frameworks: "Frameworks:",
    databases: "Databases:",
    tools: "Technologies / Tools:",
    practices: "Practices:",
  },
};
