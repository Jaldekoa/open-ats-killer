import {
  CVDataSchema,
  FormatSignalsSchema,
  LLM_HEADERS,
  MatchRequestSchema,
  OfferRequestSchema,
  ScoreRequestSchema,
  TranslateRequestSchema,
  type FormatSignals,
  type HealthResponse,
} from "@open-ats-killer/shared";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";
import { extractCv } from "./chains/extract";
import { analyzeLinkedIn, analyzeOffer, matchCvOffer, translateCv } from "./chains/others";
import { analyzeStructured } from "./chains/score";
import { maxUploadBytes, type Settings } from "./config";
import { ApiError } from "./errors";
import { createLlmContext, type LlmContext } from "./llm/context";
import { listModels } from "./llm/models";
import { readLlmConfig } from "./llm/request-config";
import { log } from "./log";
import { resolveOffer } from "./offer-input";
import { parseUpload, readUpload } from "./parsers/index";
import { parseLinkedInPdf } from "./parsers/linkedin-pdf";
import type { PromptSource } from "./prompts";

export const VERSION = "0.4.0";

export interface AppDeps {
  settings: Settings;
  prompts: PromptSource;
  /** Para tests: sustituye la creación del modelo. */
  createContext?: typeof createLlmContext;
}

type Ctx = Context;

const editedSignals = (): FormatSignals =>
  FormatSignalsSchema.parse({ file_type: "edited", extraction_quality: "good" });

/** Crea la app HTTP. No depende de Node: la misma app sirve para `server.ts` y para un Worker. */
export function createApp({ settings, prompts, createContext = createLlmContext }: AppDeps) {
  const app = new Hono();

  const llm = (c: Ctx): LlmContext =>
    createContext(
      readLlmConfig((name) => c.req.header(name), settings),
      settings,
      prompts,
    );

  async function jsonBody<T extends z.ZodType>(c: Ctx, schema: T): Promise<z.output<T>> {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      throw new ApiError(400, "El cuerpo de la petición no es JSON válido.");
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new ApiError(422, `Datos inválidos en ${issue?.path.join(".") || "la petición"}: ${issue?.message}`);
    }
    return parsed.data;
  }

  async function formBody(c: Ctx): Promise<Record<string, string | File>> {
    try {
      return (await c.req.parseBody()) as Record<string, string | File>;
    } catch {
      throw new ApiError(400, "No se pudo leer el formulario.");
    }
  }

  const fileField = (form: Record<string, string | File>, name: string): File | null => {
    const v = form[name];
    return typeof v === "object" && v && "arrayBuffer" in v && v.name ? v : null;
  };
  const textField = (form: Record<string, string | File>, name: string): string => {
    const v = form[name];
    return typeof v === "string" ? v : "";
  };
  const requireFile = (form: Record<string, string | File>, name = "file"): File => {
    const f = fileField(form, name);
    if (!f) throw new ApiError(400, "Falta el archivo.");
    return f;
  };

  app.use(
    "/api/*",
    cors({
      origin: settings.corsOrigins,
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", ...Object.values(LLM_HEADERS)],
    }),
  );

  app.use(
    "/api/*",
    bodyLimit({
      // Dos archivos (CV + oferta) y margen para el multipart/JSON.
      maxSize: maxUploadBytes(settings) * 2 + 1024 * 1024,
      onError: () => {
        throw new ApiError(413, `La petición supera el límite (${settings.maxUploadMb} MB por archivo).`);
      },
    }),
  );

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      if (err.status >= 500) log.warn(`${c.req.method} ${c.req.path} → ${err.status}: ${err.detail}`);
      return c.json({ detail: err.detail }, err.status);
    }
    if (err instanceof HTTPException) {
      return c.json({ detail: err.message || "Error" }, err.status);
    }
    log.error(`${c.req.method} ${c.req.path} → 500`, err);
    return c.json({ detail: "Error interno del servidor." }, 500);
  });

  app.notFound((c) => c.json({ detail: "Ruta no encontrada." }, 404));

  // ---------- estado y modelos ----------

  app.get("/api/health", (c) => {
    const body: HealthResponse = {
      ok: true,
      version: VERSION,
      providers: settings.providers,
      default_provider: settings.defaultProvider,
      ollama_default_url: settings.providers.includes("ollama") ? settings.ollamaBaseUrl : "",
      ollama_custom_url: settings.providers.includes("ollama") && settings.ollamaAllowCustomUrl,
      max_upload_mb: settings.maxUploadMb,
    };
    return c.json(body);
  });

  app.get("/api/models", async (c) => {
    const cfg = readLlmConfig((name) => c.req.header(name), settings, { requireModel: false });
    return c.json(await listModels(cfg, settings));
  });

  // ---------- CV ----------

  app.post("/api/analyze", async (c) => {
    const ctx = llm(c);
    const file = requireFile(await formBody(c));
    const { text, signals } = await parseUpload(file, settings);
    log.info(`Parsed upload (${signals.char_count} chars) → ${ctx.cfg.provider}/${ctx.cfg.model}`);
    const cv = await extractCv(ctx, text);
    return c.json(await analyzeStructured(ctx, cv, signals));
  });

  app.post("/api/score", async (c) => {
    const ctx = llm(c);
    const body = await jsonBody(c, ScoreRequestSchema);
    return c.json(await analyzeStructured(ctx, body.cv, body.format_signals ?? editedSignals()));
  });

  app.post("/api/translate", async (c) => {
    const ctx = llm(c);
    const body = await jsonBody(c, TranslateRequestSchema);
    return c.json(await translateCv(ctx, body.cv, body.target));
  });

  // ---------- LinkedIn ----------

  app.post("/api/linkedin", async (c) => {
    const ctx = llm(c);
    const file = requireFile(await formBody(c));
    const name = (file.name || "").toLowerCase();
    const mime = (file.type || "").split(";")[0].trim().toLowerCase();
    if (!name.endsWith(".pdf") && mime !== "application/pdf" && mime !== "application/x-pdf") {
      throw new ApiError(400, "Sube el PDF de LinkedIn (Más → Guardar en PDF).");
    }
    const data = await readUpload(file, settings);
    const text = await parseLinkedInPdf(data);
    if (!text.trim()) throw new ApiError(422, "No se pudo extraer texto del PDF de LinkedIn.");
    log.info(`LinkedIn PDF (${text.length} chars)`);
    return c.json(await analyzeLinkedIn(ctx, text));
  });

  // ---------- CV vs oferta ----------

  app.post("/api/match", async (c) => {
    const ctx = llm(c);
    const body = await jsonBody(c, MatchRequestSchema);
    const oferta = body.oferta.trim();
    if (oferta.length < 40) throw new ApiError(400, "Pega un texto de oferta más largo.");
    return c.json(await matchCvOffer(ctx, body.cv, oferta.slice(0, settings.maxChars)));
  });

  app.post("/api/match/file", async (c) => {
    const ctx = llm(c);
    const form = await formBody(c);
    const cvFile = fileField(form, "cv_file");
    const cvJson = textField(form, "cv_json").trim();
    let cv;
    if (cvFile) {
      const { text } = await parseUpload(cvFile, settings);
      cv = await extractCv(ctx, text);
    } else if (cvJson) {
      let raw: unknown;
      try {
        raw = JSON.parse(cvJson);
      } catch {
        throw new ApiError(422, "El CV del editor no es JSON válido.");
      }
      const parsed = CVDataSchema.safeParse(raw);
      if (!parsed.success) throw new ApiError(422, "El CV del editor no tiene el formato esperado.");
      cv = parsed.data;
    } else {
      throw new ApiError(400, "Sube un CV o usa el del editor.");
    }
    const offerText = await resolveOffer(settings, {
      texto: textField(form, "oferta"),
      url: textField(form, "oferta_url"),
      file: fileField(form, "oferta_file"),
    });
    return c.json(await matchCvOffer(ctx, cv, offerText));
  });

  // ---------- oferta ----------

  app.post("/api/oferta", async (c) => {
    const ctx = llm(c);
    const body = await jsonBody(c, OfferRequestSchema);
    const text = await resolveOffer(settings, { texto: body.texto, url: body.url });
    return c.json(await analyzeOffer(ctx, text));
  });

  app.post("/api/oferta/file", async (c) => {
    const ctx = llm(c);
    const file = requireFile(await formBody(c));
    const text = await resolveOffer(settings, { file });
    return c.json(await analyzeOffer(ctx, text));
  });

  return app;
}
