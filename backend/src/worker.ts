/**
 * Entrada para Cloudflare Workers (aún sin desplegar).
 *
 * Los prompts se empaquetan como texto y la configuración sale de las
 * variables del Worker. En un despliegue público conviene fijar
 * `LLM_PROVIDERS=anthropic,openai,google` (sin Ollama).
 */
import extract from "../prompts/extract.md";
import linkedin from "../prompts/linkedin.md";
import match from "../prompts/match.md";
import oferta from "../prompts/oferta.md";
import score from "../prompts/score.md";
import translate from "../prompts/translate.md";
import { createApp } from "./app";
import { loadSettings, type EnvVars } from "./config";
import { staticPromptSource } from "./prompts";

const prompts = staticPromptSource({ extract, linkedin, match, oferta, score, translate });

let app: ReturnType<typeof createApp> | null = null;

export default {
  fetch(request: Request, env: EnvVars): Response | Promise<Response> {
    app ??= createApp({ settings: loadSettings(env), prompts });
    return app.fetch(request);
  },
};
