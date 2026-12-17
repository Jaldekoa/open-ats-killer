import type { Settings } from "./config";
import { ApiError, errorMessage } from "./errors";
import { decodeEntities } from "./parsers/docx";
import { parseUpload } from "./parsers/index";

export function htmlToText(html: string): string {
  const noScripts = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const noTags = noScripts.replace(/<[^>]+>/g, " ");
  return decodeEntities(noTags.replace(/\s+/g, " ")).replace(/\s+/g, " ").trim();
}

/**
 * Hosts que no se deben descargar desde el servidor: loopback, redes privadas y
 * metadatos de nube. Evita que «pegar una URL» sirva para escanear la red interna.
 */
export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (host.includes(":")) {
    return host === "::1" || host === "::" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80") || host.startsWith("::ffff:");
  }
  return false;
}

export async function fetchUrlText(rawUrl: string, settings: Settings): Promise<string> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new ApiError(400, "La URL no es válida.");
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname) {
    throw new ApiError(400, "La URL no es válida.");
  }
  if (isBlockedHost(url.hostname)) {
    throw new ApiError(400, "Esa URL apunta a una red local. Pega el texto de la oferta.");
  }

  // Las redirecciones se siguen a mano para comprobar cada salto antes de pedirlo.
  let res: Response | null = null;
  const signal = AbortSignal.timeout(10_000);
  for (let hop = 0; hop <= 5; hop++) {
    try {
      res = await fetch(url, {
        headers: { "User-Agent": "OpenATSKiller/0.4" },
        redirect: "manual",
        signal,
      });
    } catch (err) {
      throw new ApiError(422, `No se pudo descargar la URL (${errorMessage(err)}).`, { cause: err });
    }
    const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!location) break;
    url = new URL(location, url);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || isBlockedHost(url.hostname)) {
      throw new ApiError(400, "Esa URL redirige a una red local. Pega el texto de la oferta.");
    }
    if (hop === 5) throw new ApiError(422, "La URL redirige demasiadas veces.");
  }
  if (!res) throw new ApiError(422, "No se pudo descargar la URL.");
  if (!res.ok) throw new ApiError(422, `No se pudo descargar la URL (HTTP ${res.status}).`);

  const ctype = (res.headers.get("content-type") || "").toLowerCase();
  if (ctype.includes("pdf")) throw new ApiError(422, "La URL apunta a un PDF. Súbelo como archivo.");
  const body = await res.text();
  const text = (ctype.includes("html") ? htmlToText(body) : body).trim();
  if (text.length < 40) {
    throw new ApiError(
      422,
      "La página no devolvió texto útil (a menudo las ofertas cargan con JavaScript). Pega el texto.",
    );
  }
  return text.slice(0, settings.maxChars);
}

export async function resolveOffer(
  settings: Settings,
  { texto = "", url = "", file }: { texto?: string; url?: string; file?: File | null },
): Promise<string> {
  if (file && file.name) {
    const { text } = await parseUpload(file, settings);
    return text.slice(0, settings.maxChars);
  }
  if (url.trim()) return (await fetchUrlText(url, settings)).slice(0, settings.maxChars);
  const body = texto.trim();
  if (body.length < 40) {
    throw new ApiError(400, "Pega el texto de la oferta, una URL o sube un PDF/DOCX.");
  }
  return body.slice(0, settings.maxChars);
}
