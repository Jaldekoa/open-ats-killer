import { FakeListChatModel } from "@langchain/core/utils/testing";
import { HumanMessage } from "@langchain/core/messages";
import type { LlmConfig } from "@open-ats-killer/shared";
import { describe, expect, it } from "vitest";
import { loadSettings } from "../src/config";
import { ApiError } from "../src/errors";
import { createChatModel, isOpenAIReasoningModel } from "../src/llm/chat-model";
import { providerError } from "../src/llm/errors";
import { contentText, invokeJson, parseJsonContent } from "../src/llm/json";
import { readLlmConfig } from "../src/llm/request-config";

describe("parseJsonContent", () => {
  it("objeto plano", () => {
    expect(parseJsonContent('{"overall": 70, "label": "Mejorable"}').overall).toBe(70);
  });

  it("con ```json y comas colgantes", () => {
    const data = parseJsonContent('```json\n{"overall": 70, "improvements": [{"title": "x",}],}\n```');
    expect(data.overall).toBe(70);
    expect((data.improvements as { title: string }[])[0].title).toBe("x");
  });

  it("objeto truncado", () => {
    const data = parseJsonContent('{"overall": 72, "summary": "Hola Jon, tu CV');
    expect(data.overall).toBe(72);
    expect(data.summary).toContain("Hola Jon");
  });

  it("truncado tras una clave o una coma", () => {
    expect(parseJsonContent('{"a": 1, "b": [1, 2,').a).toBe(1);
    expect(parseJsonContent('{"a": 1, "b":').a).toBe(1);
  });

  it("bloques de contenido: ignora thinking", () => {
    const blocks = [
      { type: "thinking", thinking: "{no es esto}" },
      { type: "text", text: '{"stack": 80}' },
    ];
    expect(contentText(blocks)).toBe('{"stack": 80}');
    expect(parseJsonContent(blocks).stack).toBe(80);
  });

  it("rechaza texto sin JSON", () => {
    expect(() => parseJsonContent("no hay llaves aqui")).toThrow(/JSON/);
  });
});

describe("invokeJson", () => {
  it("reintenta si el modelo no devuelve JSON", async () => {
    const model = new FakeListChatModel({ responses: ["lo siento", '{"ok": true}'] });
    const data = await invokeJson(model, [new HumanMessage("hola")], { timeoutMs: 5000 });
    expect(data).toEqual({ ok: true });
  });

  it("falla tras 3 intentos", async () => {
    const model = new FakeListChatModel({ responses: ["a", "b", "c"] });
    await expect(invokeJson(model, [new HumanMessage("hola")], { timeoutMs: 5000 })).rejects.toThrow(
      /JSON inválido tras reintentos/,
    );
  });
});

describe("readLlmConfig", () => {
  const settings = loadSettings({});
  const headers = (h: Record<string, string>) => (name: string) => h[name];

  it("por defecto usa Ollama con su URL", () => {
    const cfg = readLlmConfig(headers({ "X-LLM-Model": "qwen2.5:7b" }), settings);
    expect(cfg).toEqual({ provider: "ollama", model: "qwen2.5:7b", apiKey: "", ollamaUrl: "http://127.0.0.1:11434" });
  });

  it("exige key en proveedores en la nube", () => {
    expect(() => readLlmConfig(headers({ "X-LLM-Provider": "anthropic", "X-LLM-Model": "m" }), settings)).toThrow(
      /API key/,
    );
    const cfg = readLlmConfig(
      headers({ "X-LLM-Provider": "openai", "X-LLM-Model": "gpt-x", "X-LLM-Key": " sk-1 " }),
      settings,
    );
    expect(cfg.apiKey).toBe("sk-1");
  });

  it("exige modelo salvo al listar", () => {
    expect(() => readLlmConfig(headers({}), settings)).toThrow(/modelo/);
    expect(readLlmConfig(headers({}), settings, { requireModel: false }).model).toBe("");
  });

  it("valida el proveedor y respeta los habilitados", () => {
    expect(() => readLlmConfig(headers({ "X-LLM-Provider": "foo" }), settings)).toThrow(/desconocido/);
    const cloudOnly = loadSettings({ LLM_PROVIDERS: "anthropic,openai" });
    expect(cloudOnly.defaultProvider).toBe("anthropic");
    expect(() => readLlmConfig(headers({ "X-LLM-Provider": "ollama", "X-LLM-Model": "m" }), cloudOnly)).toThrow(
      /no está disponible/,
    );
  });

  it("host de Ollama propio, solo si se permite", () => {
    const h = headers({ "X-LLM-Model": "m", "X-Ollama-Url": "http://192.168.1.10:11434/" });
    expect(readLlmConfig(h, settings).ollamaUrl).toBe("http://192.168.1.10:11434");
    const locked = loadSettings({ OLLAMA_ALLOW_CUSTOM_URL: "false" });
    expect(readLlmConfig(h, locked).ollamaUrl).toBe("http://127.0.0.1:11434");
    expect(() => readLlmConfig(headers({ "X-LLM-Model": "m", "X-Ollama-Url": "file:///etc" }), settings)).toThrow(
      /URL/,
    );
  });
});

describe("createChatModel", () => {
  const settings = loadSettings({});
  const cfg = (provider: LlmConfig["provider"], model: string): LlmConfig => ({
    provider,
    model,
    apiKey: "k",
    ollamaUrl: "http://127.0.0.1:11434",
  });

  it("crea cada proveedor", () => {
    expect(createChatModel(cfg("anthropic", "claude-sonnet-5-5"), settings)._llmType()).toBe("anthropic");
    expect(createChatModel(cfg("openai", "gpt-4.1"), settings)._llmType()).toBe("openai");
    expect(createChatModel(cfg("google", "gemini-2.5-flash"), settings)._llmType()).toContain("google");
    expect(createChatModel(cfg("ollama", "qwen2.5:7b"), settings)._llmType()).toBe("ollama");
  });

  it("no manda temperatura a Claude ni a los modelos de razonamiento", () => {
    const claude = createChatModel(cfg("anthropic", "claude-sonnet-5-5"), settings) as unknown as {
      temperature?: number;
    };
    expect(claude.temperature).toBeUndefined();
    expect(isOpenAIReasoningModel("o3-mini")).toBe(true);
    expect(isOpenAIReasoningModel("gpt-5-mini")).toBe(true);
    expect(isOpenAIReasoningModel("gpt-5-chat-latest")).toBe(false);
    expect(isOpenAIReasoningModel("gpt-4.1")).toBe(false);
  });
});

describe("providerError", () => {
  const cfg: LlmConfig = { provider: "anthropic", model: "m", apiKey: "sk-secret", ollamaUrl: "" };

  it("key inválida → 401 sin filtrar la key", () => {
    const err = providerError(Object.assign(new Error("invalid x-api-key sk-secret"), { status: 401 }), cfg);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(401);
    expect(err.detail).not.toContain("sk-secret");
  });

  it("modelo inexistente, cuota y timeout", () => {
    expect(providerError(Object.assign(new Error("x"), { status: 404 }), cfg).status).toBe(404);
    expect(providerError(Object.assign(new Error("x"), { status: 429 }), cfg).status).toBe(429);
    expect(providerError(Object.assign(new Error("x"), { name: "TimeoutError" }), cfg).status).toBe(504);
    const other = providerError(Object.assign(new Error("boom sk-secret"), { status: 400 }), cfg);
    expect(other.status).toBe(502);
    expect(other.detail).not.toContain("sk-secret");
  });

  it("Ollama sin arrancar → 503", () => {
    const ollama: LlmConfig = { provider: "ollama", model: "m", apiKey: "", ollamaUrl: "http://127.0.0.1:1" };
    const err = providerError(new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } }), ollama);
    expect(err.status).toBe(503);
    expect(err.detail).toContain("ollama serve");
  });

  it("Gemini con key inválida (llega como 400)", () => {
    const g: LlmConfig = { ...cfg, provider: "google" };
    expect(providerError(Object.assign(new Error("API key not valid. Please pass a valid API key."), { status: 400 }), g).status).toBe(401);
  });
});
