import { FakeListChatModel } from "@langchain/core/utils/testing";
import { CVDataSchema, type LlmConfig } from "@open-ats-killer/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { coerceExtracted } from "../src/chains/extract";
import { resolveNombre } from "../src/chains/others";
import { fixGreeting } from "../src/chains/score";
import { loadSettings, type Settings } from "../src/config";
import type { LlmContext } from "../src/llm/context";
import { normalizeOllamaTag } from "../src/llm/models";
import { fsPromptSource } from "../src/node/prompt-source";
import { htmlToText, isBlockedHost } from "../src/offer-input";
import { helloPdf, linkedinLikePdf } from "./fixtures/make-pdf";

const settings = loadSettings({});
const prompts = fsPromptSource();

const EXTRACTED = {
  personalInfo: { full_name: "Lucía Navarro", headline: "Backend Engineer", email: "lucia@example.com" },
  experience: [{ company: "Acme", title: "Backend", start_date: "2020", current: true, description: "- APIs\n- Python" }],
  skills: { languages: ["Python"], tools: ["Docker"] },
  education: [{ institution: "UPV", degree: "Informática" }],
};

const SCORE = {
  overall: 72,
  keywords: 70,
  format: 80,
  experience: 65,
  stack: 75,
  label: "Mejorable",
  summary: "Hola María, tu CV alcanza un 72.",
  seniority: "Mid",
  improvements: [{ severity: "alta", title: "Cuantifica logros", items: ["Añade cifras"] }],
  skills_detected: ["FastAPI", "Python"],
};

/** App con un modelo falso que devuelve `responses` en orden. Guarda la config recibida. */
function appWith(responses: unknown[], s: Settings = settings) {
  const seen: LlmConfig[] = [];
  const app = createApp({
    settings: s,
    prompts,
    createContext: (cfg, st, pr): LlmContext => {
      seen.push(cfg);
      return {
        cfg,
        settings: st,
        prompts: pr,
        model: new FakeListChatModel({ responses: responses.map((r) => (typeof r === "string" ? r : JSON.stringify(r))) }),
      };
    },
  });
  return { app, seen };
}

const LLM = { "X-LLM-Provider": "ollama", "X-LLM-Model": "qwen2.5:7b" };

function upload(name: string, bytes: Uint8Array | string, field = "file", type = ""): FormData {
  const fd = new FormData();
  const data = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  fd.append(field, new File([data as BlobPart], name, { type }));
  return fd;
}

const CV_TEXT = `# Lucía Navarro\n\nBackend Engineer en Acme desde 2020. ${"Python FastAPI PostgreSQL ".repeat(10)}`;
const OFERTA = "Buscamos Backend Engineer con Python, FastAPI y PostgreSQL. Remoto. 45-55k.";

afterEach(() => vi.unstubAllGlobals());

describe("rutas", () => {
  it("GET /api/health no necesita proveedor", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, default_provider: "ollama", max_upload_mb: 5 });
    expect(body.providers).toEqual(["anthropic", "openai", "google", "ollama"]);
  });

  it("CORS permite las cabeceras del LLM", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/analyze", {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:4321",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "x-llm-key",
      },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:4321");
    expect(res.headers.get("access-control-allow-headers")?.toLowerCase()).toContain("x-llm-key");
  });

  it("POST /api/analyze extrae y puntúa", async () => {
    const { app, seen } = appWith([EXTRACTED, SCORE]);
    const res = await app.request("/api/analyze", { method: "POST", headers: LLM, body: upload("cv.md", CV_TEXT) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cv.personalInfo.nombre).toBe("Lucía Navarro");
    expect(body.cv.experiencia[0]).toMatchObject({ empresa: "Acme", cargo: "Backend", actual: true, bullets: ["APIs", "Python"] });
    expect(body.cv.layout.order[0]).toBe("resumen");
    expect(body.score).toMatchObject({ overall: 72, label: "Mejorable" });
    expect(body.score.summary).toBe("Hola Lucía, tu CV alcanza un 72.");
    expect(body.skills_detected).toEqual(["Python", "Docker", "FastAPI"]);
    expect(body.format_signals.file_type).toBe("md");
    expect(body.model).toBe("qwen2.5:7b");
    expect(seen[0]).toMatchObject({ provider: "ollama", model: "qwen2.5:7b" });
  });

  it("sin API key en la nube → 401 antes de leer el archivo", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/analyze", {
      method: "POST",
      headers: { "X-LLM-Provider": "anthropic", "X-LLM-Model": "claude-sonnet-5-5" },
      body: upload("cv.md", CV_TEXT),
    });
    expect(res.status).toBe(401);
    expect((await res.json()).detail).toMatch(/API key/);
  });

  it("CV vacío extraído → 502 con mensaje", async () => {
    const { app } = appWith([{ personalInfo: {} }]);
    const res = await app.request("/api/analyze", { method: "POST", headers: LLM, body: upload("cv.md", CV_TEXT) });
    expect(res.status).toBe(502);
    expect((await res.json()).detail).toMatch(/no extrajo datos/);
  });

  it("JSON inválido del modelo → 502", async () => {
    const { app } = appWith(["nope", "nope", "nope"]);
    const res = await app.request("/api/score", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ cv: CVDataSchema.parse({}) }),
    });
    expect(res.status).toBe(502);
    expect((await res.json()).detail).toMatch(/nota estructurada/);
  });

  it("POST /api/score usa señales de CV editado", async () => {
    const { app } = appWith([SCORE]);
    const cv = CVDataSchema.parse({ personalInfo: { nombre: "Ana" }, habilidades: { tools: ["Docker"] } });
    const res = await app.request("/api/score", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ cv }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.format_signals.file_type).toBe("edited");
    expect(body.score.summary).toMatch(/^Hola Ana,/);
  });

  it("POST /api/score valida el cuerpo", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/score", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ nada: 1 }),
    });
    expect(res.status).toBe(422);
  });

  it("POST /api/translate conserva foto y layout", async () => {
    const { app } = appWith([{ personalInfo: { nombre: "Ana", cargo: "Engineer" }, resumen: "Hi" }]);
    const cv = CVDataSchema.parse({
      personalInfo: { nombre: "Ana", cargo: "Ingeniera", foto: "data:x" },
      layout: { order: ["idiomas"], hidden: ["resumen"] },
    });
    const res = await app.request("/api/translate", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ cv, target: "en" }),
    });
    const body = await res.json();
    expect(body.personalInfo).toMatchObject({ cargo: "Engineer", foto: "data:x" });
    expect(body.layout.hidden).toEqual(["resumen"]);
  });

  it("POST /api/linkedin", async () => {
    const { app } = appWith([
      {
        nombre: "el candidato",
        headline: "Backend",
        score: { overall: 60, headline: 50, about: 70, experience: 60, skills: 40, visibility: 55, summary: "Hola Juan, mejora." },
        improvements: [],
      },
    ]);
    const res = await app.request("/api/linkedin", {
      method: "POST",
      headers: LLM,
      body: upload("Profile.pdf", linkedinLikePdf(), "file", "application/pdf"),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.nombre).toBe("Ana Perez Gomez");
    expect(body.score.summary).toBe("Hola Ana, mejora.");
    expect(body.pdf_no_incluye.length).toBeGreaterThan(0);
  });

  it("POST /api/linkedin rechaza no-PDF", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/linkedin", { method: "POST", headers: LLM, body: upload("cv.txt", "hola") });
    expect(res.status).toBe(400);
  });

  const MATCH = { overall: 81, summary: "Hola X, encajas.", keywords_faltan: ["Kafka"], gaps: [], cambios: [] };

  it("POST /api/match", async () => {
    const { app } = appWith([MATCH]);
    const cv = CVDataSchema.parse({ personalInfo: { nombre: "Ana Pérez" } });
    const res = await app.request("/api/match", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ cv, oferta: OFERTA }),
    });
    const body = await res.json();
    expect(body).toMatchObject({ overall: 81, summary: "Hola Ana, encajas.", keywords_faltan: ["Kafka"] });
  });

  it("POST /api/match exige una oferta larga", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/match", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ cv: CVDataSchema.parse({}), oferta: "corta" }),
    });
    expect(res.status).toBe(400);
  });

  it("POST /api/match/file con CV del editor y oferta en texto", async () => {
    const { app } = appWith([MATCH]);
    const fd = new FormData();
    fd.append("cv_json", JSON.stringify(CVDataSchema.parse({ personalInfo: { nombre: "Ana" } })));
    fd.append("oferta", OFERTA);
    const res = await app.request("/api/match/file", { method: "POST", headers: LLM, body: fd });
    expect(res.status).toBe(200);
  });

  it("POST /api/match/file con CV subido (extrae y luego compara)", async () => {
    const { app } = appWith([EXTRACTED, MATCH]);
    const fd = upload("cv.pdf", helloPdf(), "cv_file", "application/pdf");
    fd.append("oferta", OFERTA);
    const res = await app.request("/api/match/file", { method: "POST", headers: LLM, body: fd });
    expect(res.status).toBe(200);
    expect((await res.json()).summary).toBe("Hola Lucía, encajas.");
  });

  it("POST /api/oferta con texto y con URL local bloqueada", async () => {
    const { app } = appWith([{ titulo: "Backend", worth_score: 70, dice: ["Python"] }]);
    const ok = await app.request("/api/oferta", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ texto: OFERTA }),
    });
    expect(ok.status).toBe(200);
    expect((await ok.json()).worth_score).toBe(70);

    const blocked = await app.request("/api/oferta", {
      method: "POST",
      headers: { ...LLM, "Content-Type": "application/json" },
      body: JSON.stringify({ url: "http://127.0.0.1:8000/api/health" }),
    });
    expect(blocked.status).toBe(400);
  });

  it("POST /api/oferta/file", async () => {
    const { app } = appWith([{ titulo: "Backend", worth_score: 55 }]);
    const res = await app.request("/api/oferta/file", { method: "POST", headers: LLM, body: upload("oferta.txt", OFERTA) });
    expect((await res.json()).worth_score).toBe(55);
  });

  it("GET /api/models lista los de Ollama y recomienda el del .env", async () => {
    const fetchMock = vi.fn(async (_url: string | URL) =>
      Response.json({ models: [{ name: "llama3.1:8b" }, { name: "qwen2.5:7b" }] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { app } = appWith([]);
    const res = await app.request("/api/models", { headers: { "X-LLM-Provider": "ollama" } });
    expect(await res.json()).toEqual({ provider: "ollama", models: ["llama3.1:8b", "qwen2.5:7b"], recommended: "qwen2.5:7b" });
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://127.0.0.1:11434/api/tags");
  });

  it("GET /api/models con key inválida → 401", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { message: "invalid x-api-key" } }, { status: 401 })));
    const { app } = appWith([]);
    const res = await app.request("/api/models", { headers: { "X-LLM-Provider": "anthropic", "X-LLM-Key": "bad" } });
    expect(res.status).toBe(401);
  });

  it("GET /api/models filtra los modelos de OpenAI", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          data: [
            { id: "gpt-4.1", created: 3 },
            { id: "gpt-4.1-mini", created: 2 },
            { id: "text-embedding-3-large", created: 9 },
            { id: "gpt-4o-realtime-preview", created: 8 },
            { id: "o3", created: 1 },
          ],
        }),
      ),
    );
    const { app } = appWith([]);
    const res = await app.request("/api/models", { headers: { "X-LLM-Provider": "openai", "X-LLM-Key": "k" } });
    expect(await res.json()).toEqual({ provider: "openai", models: ["gpt-4.1", "gpt-4.1-mini", "o3"], recommended: "gpt-4.1-mini" });
  });

  it("Ollama apagado → 503 con instrucciones", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } });
    }));
    const { app } = appWith([]);
    const res = await app.request("/api/models", { headers: { "X-LLM-Provider": "ollama" } });
    expect(res.status).toBe(503);
    expect((await res.json()).detail).toMatch(/ollama serve/);
  });

  it("ruta desconocida → 404 JSON", async () => {
    const { app } = appWith([]);
    const res = await app.request("/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ detail: "Ruta no encontrada." });
  });
});

describe("helpers de las cadenas", () => {
  it("coerceExtracted acepta claves en inglés y skills en lista", () => {
    const out = coerceExtracted({ skills: ["Go", " "], projects: [{ name: "X", description: "Y" }], layout: { order: [] } });
    expect(out.habilidades).toEqual({ tools: ["Go"] });
    expect(out.proyectos).toEqual([{ nombre: "X", descripcion: "Y" }]);
    expect(out).not.toHaveProperty("layout");
  });

  it("coerceExtracted mapea alias de datos personales y experiencia", () => {
    const cv = CVDataSchema.parse(
      coerceExtracted({
        personal: { full_name: "Ana Pérez", title: "Backend" },
        experience: [{ company: "Acme", puesto: "Dev", descripcion: "- Hizo algo\n- Otra cosa" }],
        skills: { languages: ["Python"], tools: ["Docker"] },
      }),
    );
    expect(cv.personalInfo).toMatchObject({ nombre: "Ana Pérez", cargo: "Backend" });
    expect(cv.experiencia[0]).toMatchObject({ empresa: "Acme", cargo: "Dev", bullets: ["Hizo algo", "Otra cosa"] });
    expect(cv.habilidades.languages).toEqual(["Python"]);
  });

  it("etiquetas de Ollama con y sin :latest", () => {
    expect(normalizeOllamaTag("llama3.1:latest")).toBe(normalizeOllamaTag("llama3.1"));
    expect(normalizeOllamaTag("qwen2.5:7b")).not.toBe(normalizeOllamaTag("qwen2.5:32b"));
  });

  it("fixGreeting y resolveNombre", () => {
    expect(fixGreeting("Hola María, bien.", "Jon Aldekoa")).toBe("Hola Jon, bien.");
    expect(fixGreeting("Hola María, bien.", "")).toBe("Hola María, bien.");
    const labeled = "## Nombre\nJon Aldekoa Vázquez\n\n## Titular\nBackend";
    expect(resolveNombre("el candidato", labeled)).toBe("Jon Aldekoa Vázquez");
    expect(resolveNombre("María", labeled)).toBe("Jon Aldekoa Vázquez");
    expect(resolveNombre("Lucía Navarro", labeled)).toBe("Lucía Navarro");
  });

  it("isBlockedHost y htmlToText", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "192.168.1.1", "172.20.0.1", "169.254.169.254", "[::1]", "foo.internal"]) {
      expect(isBlockedHost(h)).toBe(true);
    }
    for (const h of ["example.com", "8.8.8.8", "172.32.0.1"]) expect(isBlockedHost(h)).toBe(false);
    expect(htmlToText("<p>Hola&nbsp;<b>mundo</b></p><script>x()</script>")).toBe("Hola mundo");
  });
});
