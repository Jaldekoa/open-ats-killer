import type { AnalysisStats, CVData, FormatSignals } from "@open-ats-killer/shared";

/** Skills de todos los grupos, sin vacíos ni duplicados (sin distinguir mayúsculas). */
export function flattenSkills(cv: CVData): string[] {
  const h = cv.habilidades;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const group of [h.languages, h.frameworks, h.databases, h.tools, h.practices]) {
    for (const item of group) {
      const key = item.trim();
      if (!key) continue;
      const low = key.toLowerCase();
      if (seen.has(low)) continue;
      seen.add(low);
      out.push(key);
    }
  }
  return out;
}

export function draftText(cv: CVData): string {
  const p = cv.personalInfo;
  const chunks: string[] = [p.nombre, p.cargo, p.email, p.telefono, p.linkedin, p.ubicacion, p.website, cv.resumen];
  for (const job of cv.experiencia) {
    chunks.push(job.empresa, job.cargo, job.ubicacion, job.fechaInicio, job.fechaFin, ...job.bullets);
  }
  for (const proj of cv.proyectos) chunks.push(proj.nombre, proj.descripcion, proj.url);
  for (const edu of cv.educacion) chunks.push(edu.institucion, edu.titulo, edu.campo, ...edu.logros);
  for (const cert of cv.certificados) chunks.push(cert.nombre, cert.emisor, cert.fecha);
  chunks.push(...flattenSkills(cv));
  for (const lang of cv.idiomas) chunks.push(lang.idioma, lang.nivel);
  return chunks.filter(Boolean).join(" ");
}

/** Como `\w+` de Python con Unicode: letras, números, marcas y guion bajo. */
export function wordCount(text: string): number {
  return text.match(/[\p{L}\p{M}\p{N}_]+/gu)?.length ?? 0;
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + needle.length)) count++;
  return count;
}

export function computeStats(cv: CVData, signals?: FormatSignals | null): AnalysisStats {
  const text = draftText(cv);
  const words = wordCount(text);
  const pages =
    signals && !["edited", "unknown"].includes(signals.file_type) && signals.page_count
      ? signals.page_count
      : words
        ? Math.max(1, Math.ceil(words / 450))
        : 1;
  const lower = text.toLowerCase();
  const hits = flattenSkills(cv)
    .filter((s) => s.length > 1)
    .reduce((acc, s) => acc + countOccurrences(lower, s.toLowerCase()), 0);
  const density = Math.round((1000 * hits) / Math.max(words, 1)) / 10;
  return { words, pages, keyword_density: density };
}
