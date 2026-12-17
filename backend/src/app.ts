import type { HealthResponse } from "@open-ats-killer/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import type { Settings } from "./config";
import { ApiError } from "./errors";
import { log } from "./log";

export const VERSION = "0.4.0";

export type AppEnv = {
  Variables: {
    settings: Settings;
  };
};

/** Crea la app HTTP. No depende de Node: la misma app sirve para `server.ts` y para un Worker. */
export function createApp(settings: Settings) {
  const app = new Hono<AppEnv>();

  app.use(
    "/api/*",
    cors({
      origin: settings.corsOrigins,
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "X-LLM-Provider", "X-LLM-Model", "X-LLM-Key", "X-Ollama-Url"],
    }),
  );

  app.use("*", async (c, next) => {
    c.set("settings", settings);
    await next();
  });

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

  app.get("/api/health", (c) => {
    const body: HealthResponse = {
      ok: true,
      version: VERSION,
      providers: settings.providers,
      default_provider: settings.defaultProvider,
      ollama_default_url: settings.providers.includes("ollama") ? settings.ollamaBaseUrl : "",
      max_upload_mb: settings.maxUploadMb,
    };
    return c.json(body);
  });

  return app;
}
