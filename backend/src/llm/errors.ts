import { PROVIDERS, type LlmConfig } from "@open-ats-killer/shared";
import { ApiError, errorMessage } from "../errors";

interface ErrorShape {
  status?: unknown;
  status_code?: unknown;
  statusCode?: unknown;
  lc_error_code?: unknown;
  name?: unknown;
  message?: unknown;
  cause?: unknown;
}

function statusOf(e: ErrorShape): number | undefined {
  for (const v of [e.status, e.status_code, e.statusCode]) if (typeof v === "number") return v;
  return undefined;
}

function isNetworkError(err: unknown): boolean {
  let e: unknown = err;
  for (let depth = 0; e && typeof e === "object" && depth < 4; depth++) {
    const shape = e as ErrorShape & { code?: unknown };
    const msg = String(shape.message ?? "");
    if (
      ["ECONNREFUSED", "ENOTFOUND", "ECONNRESET", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"].includes(String(shape.code)) ||
      /fetch failed|failed to fetch|network/i.test(msg)
    ) {
      return true;
    }
    e = shape.cause;
  }
  return false;
}

/**
 * Traduce un error del proveedor a un mensaje que el usuario pueda resolver
 * (key mal puesta, modelo inexistente, cuota…). Nunca incluye la API key.
 */
export function providerError(err: unknown, cfg: LlmConfig): ApiError {
  if (err instanceof ApiError) return err;
  const label = PROVIDERS[cfg.provider].label;
  const e = (err && typeof err === "object" ? err : {}) as ErrorShape;
  const status = statusOf(e);
  const code = typeof e.lc_error_code === "string" ? e.lc_error_code : "";
  const msg = redact(errorMessage(err), cfg);

  if (e.name === "TimeoutError" || e.name === "AbortError" || code === "MODEL_ABORTED") {
    return new ApiError(504, "El modelo tardó demasiado. Prueba un modelo más rápido o vuelve a intentarlo.", {
      cause: err,
    });
  }
  if (cfg.provider === "ollama" && isNetworkError(err)) {
    return new ApiError(
      503,
      `No se pudo conectar con Ollama en ${cfg.ollamaUrl}. Instálalo y arranca \`ollama serve\`, o revisa la dirección.`,
      { cause: err },
    );
  }
  if (isNetworkError(err)) {
    return new ApiError(502, `No se pudo conectar con ${label}. Revisa tu conexión.`, { cause: err });
  }
  if (
    code === "MODEL_AUTHENTICATION" ||
    status === 401 ||
    status === 403 ||
    /api[_ ]key[_ ]invalid|api key not valid|invalid x-api-key|incorrect api key/i.test(msg)
  ) {
    return new ApiError(401, `${label} rechazó la API key. Revísala en «Proveedor de IA».`, { cause: err });
  }
  if (code === "MODEL_NOT_FOUND" || status === 404 || /model.*not found|not found.*model/i.test(msg)) {
    const hint = cfg.provider === "ollama" ? ` Ejecuta: ollama pull ${cfg.model}` : " Elige otro en «Proveedor de IA».";
    return new ApiError(404, `${label} no tiene el modelo «${cfg.model}».${hint}`, { cause: err });
  }
  if (code === "MODEL_RATE_LIMIT" || status === 429 || /quota|rate limit|resource.?exhausted/i.test(msg)) {
    return new ApiError(429, `${label} ha limitado las peticiones o no te queda saldo. Espera un poco o revisa tu cuenta.`, {
      cause: err,
    });
  }
  if (code === "CONTEXT_OVERFLOW") {
    return new ApiError(413, "El texto es demasiado largo para este modelo.", { cause: err });
  }
  if (typeof status === "number" && status >= 400 && status < 500) {
    return new ApiError(502, `${label} rechazó la petición: ${msg.slice(0, 300)}`, { cause: err });
  }
  return new ApiError(502, `${label} falló: ${msg.slice(0, 300)}`, { cause: err });
}

/** Quita la key si el proveedor la repite en su mensaje de error. */
function redact(message: string, cfg: LlmConfig): string {
  return cfg.apiKey ? message.split(cfg.apiKey).join("***") : message;
}
