/** Arranque en Node (desarrollo local). Lee el `.env` de la raíz del repo si existe. */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { loadSettings } from "./config";
import { log } from "./log";
import { fsPromptSource } from "./node/prompt-source";

const rootEnv = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const settings = loadSettings(process.env);
const app = createApp({ settings, prompts: fsPromptSource() });

serve({ fetch: app.fetch, port: settings.port, hostname: "127.0.0.1" }, (info) => {
  log.info(`API en http://127.0.0.1:${info.port} · proveedores: ${settings.providers.join(", ")}`);
});
