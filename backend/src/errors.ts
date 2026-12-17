import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Error con código HTTP y un `detail` legible para el usuario.
 * Se serializa como `{ "detail": "…" }`, igual que hacía FastAPI,
 * para que el frontend lo muestre tal cual.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly detail: string,
    options?: { cause?: unknown },
  ) {
    super(detail, options);
    this.name = "ApiError";
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}
