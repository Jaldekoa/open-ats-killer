import {
  CVDataSchema,
  LinkedInResultSchema,
  MatchResultSchema,
  OfferResultSchema,
  type CVData,
  type CvLang,
  type LinkedInResult,
  type MatchResult,
  type OfferResult,
} from "@open-ats-killer/shared";
import type { z } from "zod";
import { ApiError } from "../errors";
import { runJsonPrompt, type LlmContext } from "../llm/context";
import { coerceExtracted } from "./extract";
import { firstName, fixGreeting } from "./score";

function validate<T extends z.ZodType>(schema: T, payload: unknown, detail: string): z.output<T> {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(502, `${detail} (${parsed.error.issues[0]?.path.join(".")}: ${parsed.error.issues[0]?.message}).`);
  }
  return parsed.data;
}

// ---------- traducción ----------

export async function translateCv(ctx: LlmContext, cv: CVData, target: CvLang): Promise<CVData> {
  const detail = "No se pudo traducir el CV";
  const payload = await runJsonPrompt(
    ctx,
    "translate",
    { target: target === "en" ? "inglés" : "español", cv_json: JSON.stringify(cv, null, 2) },
    detail,
  );
  const result = validate(CVDataSchema, coerceExtracted(payload), detail);
  result.layout = cv.layout;
  result.personalInfo.foto = cv.personalInfo.foto;
  return result;
}

// ---------- LinkedIn ----------

const PLACEHOLDER_NAMES = new Set([
  "el candidato",
  "candidato",
  "maría",
  "maria",
  "juan",
  "nombre",
  "apellido",
  "nombre apellido",
]);
const NAME_HEADING = /^## Nombre\s*\n(.+)$/m;

/** Prefiere el nombre del PDF si el modelo devolvió un nombre de relleno. */
export function resolveNombre(raw: string, profileText: string): string {
  const name = (raw || "").trim();
  if (name && !PLACEHOLDER_NAMES.has(name.toLowerCase()) && !name.toLowerCase().includes("candidato")) return name;
  const match = NAME_HEADING.exec(profileText || "");
  return match ? match[1].trim() : name;
}

const PDF_NO_INCLUYE = [
  "Recomendaciones de terceros",
  "Número de validaciones (endorsements)",
  "Skills fijadas (pinned)",
  "Actividad y publicaciones",
  "OpenToWork",
];

export async function analyzeLinkedIn(ctx: LlmContext, profileText: string): Promise<LinkedInResult> {
  const detail = "El modelo no analizó el perfil";
  const payload = await runJsonPrompt(
    ctx,
    "linkedin",
    { profile_text: profileText.slice(0, ctx.settings.maxChars) },
    detail,
  );
  const result = validate(LinkedInResultSchema, payload, detail);

  const nombre = resolveNombre(result.nombre, profileText);
  if (nombre) {
    result.nombre = nombre;
    result.score.summary = fixGreeting(result.score.summary, nombre);
  }
  if (!result.score.summary) {
    const first = firstName(nombre, "");
    result.score.summary = `${first ? `Hola ${first}, ` : ""}revisa el informe: el PDF de LinkedIn se analizó.`;
  }
  result.model = ctx.cfg.model;
  result.improvements = result.improvements.slice(0, 8);
  if (!result.pdf_no_incluye.length) result.pdf_no_incluye = [...PDF_NO_INCLUYE];
  return result;
}

// ---------- CV vs oferta ----------

export async function matchCvOffer(ctx: LlmContext, cv: CVData, oferta: string): Promise<MatchResult> {
  const detail = "El modelo no calculó el match";
  const payload = await runJsonPrompt(
    ctx,
    "match",
    {
      nombre: firstName(cv.personalInfo.nombre),
      cv_json: JSON.stringify(cv, null, 2),
      oferta: oferta.slice(0, ctx.settings.maxChars),
    },
    detail,
  );
  const result = validate(MatchResultSchema, payload, detail);
  result.summary = fixGreeting(result.summary, cv.personalInfo.nombre);
  result.model = ctx.cfg.model;
  result.gaps = result.gaps.slice(0, 6);
  result.cambios = result.cambios.slice(0, 8);
  return result;
}

// ---------- oferta ----------

export async function analyzeOffer(ctx: LlmContext, oferta: string): Promise<OfferResult> {
  const detail = "El modelo no analizó la oferta";
  const payload = await runJsonPrompt(ctx, "oferta", { oferta: oferta.slice(0, ctx.settings.maxChars) }, detail);
  const result = validate(OfferResultSchema, payload, detail);
  result.model = ctx.cfg.model;
  return result;
}
