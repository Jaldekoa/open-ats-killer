import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { PromptName, PromptSource } from "../prompts";

export const PROMPTS_DIR = fileURLToPath(new URL("../../prompts/", import.meta.url));

/** Lee `backend/prompts/<nombre>.md` en cada llamada: editar el .md surte efecto sin reiniciar. */
export function fsPromptSource(dir = PROMPTS_DIR): PromptSource {
  return async (name: PromptName) => {
    try {
      return await readFile(`${dir}${name}.md`, "utf8");
    } catch {
      throw new Error(`Falta el prompt ${dir}${name}.md.`);
    }
  };
}
