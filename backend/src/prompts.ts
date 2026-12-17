/**
 * Prompts en `backend/prompts/<nombre>.md`, con encabezados `# System` y `# User`.
 *
 * El núcleo no lee del disco: recibe un `PromptSource`. En Node (`server.ts`) se
 * leen los .md en cada petición, así que editar un prompt no exige reiniciar;
 * en un Worker se empaquetan como texto al compilar.
 */

export const PROMPT_NAMES = ["extract", "score", "translate", "linkedin", "match", "oferta"] as const;

export type PromptName = (typeof PROMPT_NAMES)[number];

/** Devuelve el markdown crudo de un prompt. */
export type PromptSource = (name: PromptName) => string | Promise<string>;

export interface PromptPair {
  system: string;
  user: string;
}

const HEADING = /^#\s+(System|User)\s*$/i;

export function parsePrompt(markdown: string, name = "prompt"): PromptPair {
  const out: Record<"system" | "user", string> = { system: "", user: "" };
  let section: "system" | "user" | null = null;
  let buf: string[] = [];

  const flush = () => {
    if (section) out[section] = buf.join("\n").trim();
    buf = [];
  };

  for (const line of markdown.split(/\r?\n/)) {
    const match = HEADING.exec(line);
    if (match) {
      flush();
      section = match[1].toLowerCase() as "system" | "user";
      continue;
    }
    buf.push(line);
  }
  flush();

  if (!out.system || !out.user) {
    throw new Error(`${name}.md debe tener encabezados '# System' y '# User'.`);
  }
  return out;
}

export async function loadPrompt(source: PromptSource, name: PromptName): Promise<PromptPair> {
  return parsePrompt(await source(name), name);
}

/**
 * Rellena `{placeholder}` como `str.format` de Python: `{{` y `}}` son llaves
 * literales (los ejemplos JSON de los prompts las usan) y un placeholder sin
 * valor es un error.
 */
export function formatPrompt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{\{|\}\}|\{(\w+)\}/g, (token, key: string | undefined) => {
    if (token === "{{") return "{";
    if (token === "}}") return "}";
    if (key === undefined || !(key in values)) {
      throw new Error(`Falta el valor de {${key}} en el prompt.`);
    }
    return String(values[key]);
  });
}

/** Lista fija para Workers: mapa nombre → markdown importado como texto. */
export function staticPromptSource(prompts: Record<PromptName, string>): PromptSource {
  return (name) => prompts[name];
}
