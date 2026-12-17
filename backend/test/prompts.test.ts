import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fsPromptSource, PROMPTS_DIR } from "../src/node/prompt-source";
import { PROMPT_NAMES, formatPrompt, loadPrompt, parsePrompt } from "../src/prompts";

const source = fsPromptSource();

describe("prompts", () => {
  it("existen y tienen sus placeholders", async () => {
    const extract = await loadPrompt(source, "extract");
    expect(extract.user).toContain("{cv_text}");
    expect(extract.system.toLowerCase()).toContain("languages");

    const score = await loadPrompt(source, "score");
    for (const p of ["{cv_json}", "{nombre}", "{signals_json}"]) expect(score.user).toContain(p);
    expect(score.system.toLowerCase()).toContain("overall");

    const translate = await loadPrompt(source, "translate");
    expect(translate.user).toContain("{target}");
    expect(translate.user).toContain("{cv_json}");

    const linkedin = await loadPrompt(source, "linkedin");
    expect(linkedin.user).toContain("{profile_text}");
    expect(linkedin.system.toLowerCase()).toContain("titular");
    expect(linkedin.system.toLowerCase()).toContain("opentowork");

    const match = await loadPrompt(source, "match");
    expect(match.user).toContain("{oferta}");
    expect(match.user).toContain("{cv_json}");
    expect(match.system).toContain("keywords_faltan");
    expect(match.system.toLowerCase()).toContain("no inventes");

    const oferta = await loadPrompt(source, "oferta");
    expect(oferta.user).toContain("{oferta}");
    expect(oferta.system).toContain("green_flags");
    expect(oferta.system).toContain("red_flags");
    expect(oferta.system.toLowerCase()).toContain("salario competitivo");

    const files = readdirSync(PROMPTS_DIR).filter((f) => f.endsWith(".md"));
    expect(new Set(files)).toEqual(new Set(PROMPT_NAMES.map((n) => `${n}.md`)));
  });

  it("todos los prompts se pueden rellenar con sus valores", async () => {
    const values = {
      cv_text: "x",
      cv_json: "{}",
      nombre: "Ana",
      signals_json: "{}",
      words: 1,
      pages: 1,
      density: 0,
      target: "inglés",
      profile_text: "x",
      oferta: "x",
    };
    for (const name of PROMPT_NAMES) {
      const p = await loadPrompt(source, name);
      expect(() => formatPrompt(p.user, values)).not.toThrow();
      expect(() => formatPrompt(p.system, values)).not.toThrow();
    }
  });

  it("parsePrompt exige ambos encabezados", () => {
    expect(() => parsePrompt("# System\nhola")).toThrow(/User/);
    expect(parsePrompt("# System\r\nA\r\n# User\r\nB")).toEqual({ system: "A", user: "B" });
  });
});

describe("formatPrompt", () => {
  it("se comporta como str.format", () => {
    expect(formatPrompt('Hola {nombre}: {{"a": {n}}}', { nombre: "Jon", n: 3 })).toBe('Hola Jon: {"a": 3}');
  });

  it("falla con un placeholder sin valor", () => {
    expect(() => formatPrompt("{falta}", {})).toThrow(/falta/);
  });
});
