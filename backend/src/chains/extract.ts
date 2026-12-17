import { CVDataSchema, CVLayoutSchema, type CVData } from "@open-ats-killer/shared";
import { ApiError } from "../errors";
import { runJsonPrompt, type LlmContext } from "../llm/context";
import { log } from "../log";

type Obj = Record<string, unknown>;

const PERSONAL: Record<string, string> = {
  full_name: "nombre",
  name: "nombre",
  headline: "cargo",
  title: "cargo",
  phone: "telefono",
  location: "ubicacion",
};
const JOB: Record<string, string> = {
  puesto: "cargo",
  title: "cargo",
  company: "empresa",
  start_date: "fechaInicio",
  end_date: "fechaFin",
  current: "actual",
  location: "ubicacion",
};
const EDU: Record<string, string> = {
  institution: "institucion",
  degree: "titulo",
  field: "campo",
  start_date: "fechaInicio",
  end_date: "fechaFin",
};
const PROJ: Record<string, string> = { name: "nombre", description: "descripcion" };
const LANG: Record<string, string> = { name: "idioma", level: "nivel", language: "idioma" };
const CERT: Record<string, string> = { name: "nombre", issuer: "emisor", date: "fecha" };

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

function rename(item: Obj, aliases: Record<string, string>): Obj {
  const out: Obj = { ...item };
  for (const [src, dst] of Object.entries(aliases)) {
    if (src in out && !(dst in out)) {
      out[dst] = out[src];
      delete out[src];
    }
  }
  return out;
}

function bullets(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((x) => String(x).trim()).filter(Boolean);
  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\r?\n/)
      .map((ln) => ln.replace(/^[-•\s]+/, "").trim())
      .filter(Boolean);
  }
  return [];
}

const firstOf = (data: Obj, ...keys: string[]): unknown => {
  for (const k of keys) if (data[k]) return data[k];
  return undefined;
};

/** Acepta claves en inglés o con nombres alternativos y las lleva al formato del editor. */
export function coerceExtracted(payload: Obj): Obj {
  const data: Obj = { ...payload };

  const personal = firstOf(data, "personalInfo", "personal") ?? {};
  if (isObj(personal)) data.personalInfo = rename(personal, PERSONAL);

  const jobs = firstOf(data, "experiencia", "experience") ?? [];
  if (Array.isArray(jobs)) {
    data.experiencia = jobs.filter(isObj).map((job) => {
      const row = rename(job, JOB);
      if (!Array.isArray(row.bullets)) {
        row.bullets = bullets(row.descripcion ?? row.description ?? row.bullets);
      }
      return row;
    });
  }

  const skills = firstOf(data, "habilidades", "skills") ?? {};
  if (Array.isArray(skills)) {
    data.habilidades = { tools: skills.map(String).filter((s) => s.trim()) };
  } else if (isObj(skills)) {
    data.habilidades = {
      languages: skills.languages || [],
      frameworks: skills.frameworks || [],
      databases: skills.databases || [],
      tools: skills.tools || [],
      practices: skills.practices || [],
    };
  }

  const lists: [string, string, Record<string, string>][] = [
    ["educacion", "education", EDU],
    ["proyectos", "projects", PROJ],
    ["idiomas", "languages", LANG],
    ["certificados", "certifications", CERT],
  ];
  for (const [es, en, aliases] of lists) {
    const items = firstOf(data, es, en) ?? [];
    if (Array.isArray(items)) data[es] = items.filter(isObj).map((x) => rename(x, aliases));
  }

  delete data.layout;
  return data;
}

function isEmpty(cv: CVData): boolean {
  const h = cv.habilidades;
  return (
    !cv.personalInfo.nombre.trim() &&
    !cv.experiencia.length &&
    !h.languages.length &&
    !h.frameworks.length &&
    !h.tools.length
  );
}

export async function extractCv(ctx: LlmContext, rawText: string): Promise<CVData> {
  const clipped = rawText.slice(0, ctx.settings.maxChars);
  const payload = await runJsonPrompt(
    ctx,
    "extract",
    { cv_text: clipped },
    "El modelo no devolvió un CV estructurado válido",
  );
  let cv: CVData;
  try {
    cv = CVDataSchema.parse(coerceExtracted(payload));
  } catch (err) {
    throw new ApiError(502, `El modelo no devolvió un CV estructurado válido (${(err as Error).message}).`, {
      cause: err,
    });
  }
  cv.personalInfo.foto = "";
  cv.layout = CVLayoutSchema.parse({});
  if (isEmpty(cv)) {
    log.warn(`Extracted CV is empty (chars=${clipped.length})`);
    throw new ApiError(
      502,
      "El modelo no extrajo datos del CV. Revisa el archivo (texto seleccionable) o prueba de nuevo.",
    );
  }
  log.info(`Extracted CV jobs=${cv.experiencia.length}`);
  return cv;
}
