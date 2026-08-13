import type { AnalysisStats, CVData, FormatSignals } from "./types";
import { flattenSkills } from "./types";

export function draftText(cv: CVData): string {
  const p = cv.personalInfo;
  return [
    p.nombre,
    p.cargo,
    p.email,
    p.telefono,
    p.linkedin,
    p.ubicacion,
    p.website,
    cv.resumen,
    ...cv.experiencia.flatMap((j) => [j.empresa, j.cargo, j.ubicacion, ...j.bullets]),
    ...cv.proyectos.flatMap((j) => [j.nombre, j.descripcion, j.url]),
    ...cv.educacion.flatMap((j) => [j.institucion, j.titulo, j.campo, ...j.logros]),
    ...(cv.certificados ?? []).flatMap((j) => [j.nombre, j.emisor, j.fecha]),
    ...flattenSkills(cv),
    ...cv.idiomas.flatMap((j) => [j.idioma, j.nivel]),
  ]
    .filter(Boolean)
    .join(" ");
}

/** Word / page counts for the editor chrome. Not a score. */
export function computeStats(cv: CVData, signals?: FormatSignals): AnalysisStats {
  const text = draftText(cv);
  const words = (text.match(/\w+/g) || []).length;
  const pages =
    signals && signals.file_type !== "edited" && signals.page_count
      ? signals.page_count
      : Math.max(1, Math.ceil(words / 450) || 1);
  const skills = flattenSkills(cv);
  const lower = text.toLowerCase();
  const hits = skills.reduce((n, s) => n + (s.length > 1 ? lower.split(s.toLowerCase()).length - 1 : 0), 0);
  return { words, pages, keyword_density: Math.round((1000 * hits) / Math.max(words, 1)) / 10 };
}
