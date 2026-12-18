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

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

type WorkerEnv = EnvVars & { ASSETS?: AssetsBinding };

let app: ReturnType<typeof createApp> | null = null;

export default {
  fetch(request: Request, env: WorkerEnv): Response | Promise<Response> {
    const { pathname } = new URL(request.url);
    if (env.ASSETS && pathname !== "/api" && !pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }
    const { ASSETS: _assets, ...vars } = env;
    app ??= createApp({ settings: loadSettings(vars as EnvVars), prompts });
    return app.fetch(request);
  },
};
