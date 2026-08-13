import type { AnalysisResult, AnalysisStats, CVData, FormatSignals, Improvement, ScoreBreakdown } from "./types";
import { flattenSkills } from "./types";

const ACTION = [
  "lideré",
  "lidere",
  "led",
  "managed",
  "built",
  "desarrollé",
  "implemented",
  "implementé",
  "designed",
  "diseñé",
  "created",
  "improved",
  "mejoré",
  "reduced",
  "reduje",
  "increased",
  "aumenté",
  "optimized",
  "launched",
  "coordinated",
  "migrated",
  "automated",
  "introduced",
  "developed",
];

const QUANT =
  /(\d+(?:[.,]\d+)?\s*%|€\s*\d|\d+\s*€|\$\s*\d|\d+(?:[.,]\d+)?\s*(?:k|m|millones|million|millions|usuarios|personas|clientes|equipos|hotels|entries))/i;

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function bulletsOf(cv: CVData): string[] {
  return cv.experiencia.flatMap((j) => j.bullets.map((b) => b.trim()).filter(Boolean));
}

function yearOf(value: string): number | null {
  const m = (value || "").match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

function yearsExperience(cv: CVData): number {
  const now = new Date().getFullYear();
  let total = 0;
  for (const job of cv.experiencia) {
    const start = yearOf(job.fechaInicio);
    const end = job.actual ? now : (yearOf(job.fechaFin) ?? now);
    if (start) total += Math.max(0, end - start);
  }
  if (total) return total;
  const mentioned = (cv.resumen || "").toLowerCase().match(/(\d+)\s*(?:años|anos|years)/);
  return mentioned ? Number(mentioned[1]) : 0;
}

export function estimateSeniority(cv: CVData): string {
  const text = [cv.personalInfo.cargo, cv.resumen, ...cv.experiencia.map((j) => j.cargo)].join(" ").toLowerCase();
  const years = yearsExperience(cv);
  if (/(staff|principal|director|head of|cto|vp)/.test(text)) return "Staff / dirección";
  if (/(junior|jr\.|becario|intern|estudiante)/.test(text) && years < 4) return "Junior";
  if (/(senior|sr\.|lead|líder|tech lead)/.test(text) || years >= 5) return "Senior";
  if (years < 2) return "Junior";
  return "Mid";
}

export function scoreLabel(n: number): string {
  if (n >= 85) return "Excelente";
  if (n >= 75) return "Bueno";
  if (n >= 55) return "Mejorable";
  return "Crítico";
}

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

export function localRescore(current: AnalysisResult, opts: { markEdited?: boolean } = {}): AnalysisResult {
  const cv = current.cv;
  const signals: FormatSignals = opts.markEdited
    ? { ...current.format_signals, file_type: "edited" }
    : current.format_signals;
  const improvements: Improvement[] = [];
  const p = cv.personalInfo;

  let format = signals.file_type === "edited" ? 94 : 92;
  if (signals.file_type !== "edited") {
    if (signals.has_multi_column) {
      format -= 25;
      improvements.push({
        severity: "alta",
        title: "Evitar el diseño a dos columnas",
        items: ["Pasa el contenido a una sola columna en el editor."],
      });
    }
    if (signals.has_tables) {
      format -= 18;
      improvements.push({
        severity: "alta",
        title: "Sustituir tablas por texto lineal",
        items: ["Muévelas a listas o frases: los parsers suelen saltárselas."],
      });
    }
  }
  if (!p.email && !p.telefono) {
    format -= 15;
    improvements.push({
      severity: "alta",
      title: "Añadir datos de contacto",
      items: ["Falta email y teléfono."],
    });
  }
  if (!p.nombre) {
    format -= 10;
    improvements.push({
      severity: "alta",
      title: "Incluir el nombre completo en la cabecera",
      items: ["No se detectó el nombre."],
    });
  }

  const bullets = bulletsOf(cv);
  const quantified = bullets.filter((b) => QUANT.test(b));
  let experience = 40;
  if (cv.experiencia.length) experience += 15;
  if (bullets.length) {
    experience += 10;
    const ratio = quantified.length / bullets.length;
    experience += ratio * 30;
    if (ratio < 0.35) {
      const company = cv.experiencia[0]?.empresa || "tu último puesto";
      improvements.push({
        severity: "alta",
        title: `Cuantificar logros en ${company}`,
        items: ["Añade métricas (%, tiempo, usuarios, dinero) en los bullets."],
      });
    }
  }
  const verbHits = bullets.filter((b) => ACTION.includes((b.split(/\s+/)[0] || "").toLowerCase().replace(/[:,.]$/, ""))).length;
  if (bullets.length && verbHits / bullets.length < 0.5) {
    improvements.push({
      severity: "media",
      title: "Empezar cada logro con un verbo de acción",
      items: ["Usa Lideré, Reduje, Built, Led… Evita «responsable de»."],
    });
  }
  if (!cv.experiencia.length) {
    experience = 20;
    improvements.push({
      severity: "alta",
      title: "Añadir experiencia laboral estructurada",
      items: ["Incluye al menos un puesto con 2–4 logros."],
    });
  }

  const skills = flattenSkills(cv);
  let stack = 30 + Math.min(50, skills.length * 4);
  if (skills.length < 8) {
    improvements.push({
      severity: "alta",
      title: "Ampliar keywords en la sección de habilidades",
      items: ["Lista lenguajes, frameworks, bases de datos, herramientas y prácticas."],
    });
  }

  let keywords = 45;
  if (p.cargo) keywords += 15;
  else {
    improvements.push({
      severity: "media",
      title: "Añadir un título profesional",
      items: ["Los ATS lo tratan como cargo objetivo."],
    });
  }
  if (cv.educacion.length) keywords += 8;
  if (cv.idiomas.length) keywords += 5;
  const missingLang = cv.idiomas.filter((i) => i.idioma && !i.nivel);
  if (missingLang.length) {
    improvements.push({
      severity: "media",
      title: "Precisar nivel de idioma",
      items: [`${missingLang.map((i) => i.idioma).join(", ")} aparece sin nivel (B2, C1…).`],
    });
  }
  if (!p.linkedin && !p.website) {
    improvements.push({
      severity: "baja",
      title: "Añadir portfolio o LinkedIn",
      items: ["Un enlace aumenta la ratio de respuesta."],
    });
  }

  const score: ScoreBreakdown = {
    keywords: clamp(keywords),
    format: clamp(format),
    experience: clamp(experience),
    stack: clamp(stack),
    overall: 0,
    label: "",
    summary: current.score.summary,
  };
  score.overall = clamp(score.keywords * 0.25 + score.format * 0.25 + score.experience * 0.3 + score.stack * 0.2);
  score.label = scoreLabel(score.overall);
  const stats = computeStats(cv, signals);
  const seniority = estimateSeniority(cv);

  return {
    ...current,
    cv,
    score,
    stats,
    improvements: improvements.slice(0, 8),
    seniority,
    skills_detected: skills,
    format_signals: signals,
  };
}
