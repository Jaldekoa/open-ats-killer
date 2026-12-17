import { describe, expect, it } from "vitest";
import {
  CVDataSchema,
  DEFAULT_SECTION_ORDER,
  ImprovementSchema,
  LLMScoreResultSchema,
  OfferResultSchema,
} from "./schemas";

describe("CVDataSchema", () => {
  it("rellena un CV vacío con defaults", () => {
    const cv = CVDataSchema.parse({});
    expect(cv.personalInfo.nombre).toBe("");
    expect(cv.experiencia).toEqual([]);
    expect(cv.habilidades.tools).toEqual([]);
    expect(cv.layout.order).toEqual(DEFAULT_SECTION_ORDER);
    expect(cv.layout.hidden).toEqual([]);
  });

  it("acepta nulls del modelo y pone ids", () => {
    const cv = CVDataSchema.parse({
      personalInfo: null,
      resumen: null,
      experiencia: [{ empresa: "ACME", bullets: "Hice cosas", actual: "true", fechaInicio: 2020 }],
      idiomas: [{ idioma: "Inglés", nivel: null }],
    });
    expect(cv.personalInfo.email).toBe("");
    expect(cv.resumen).toBe("");
    expect(cv.experiencia[0].id).toMatch(/^exp-[0-9a-f]{8}$/);
    expect(cv.experiencia[0].bullets).toEqual(["Hice cosas"]);
    expect(cv.experiencia[0].actual).toBe(true);
    expect(cv.experiencia[0].fechaInicio).toBe("2020");
    expect(cv.idiomas[0].nivel).toBe("");
  });

  it("conserva ids existentes y filtra secciones desconocidas", () => {
    const cv = CVDataSchema.parse({
      proyectos: [{ id: "proj-1", nombre: "X" }],
      layout: { order: ["idiomas", "foo"], hidden: ["resumen", "bar"] },
    });
    expect(cv.proyectos[0].id).toBe("proj-1");
    expect(cv.layout.order).toEqual(["idiomas"]);
    expect(cv.layout.hidden).toEqual(["resumen"]);
  });

  it("no comparte arrays entre parseos", () => {
    const a = CVDataSchema.parse({});
    a.habilidades.tools.push("x");
    a.layout.order.pop();
    const b = CVDataSchema.parse({});
    expect(b.habilidades.tools).toEqual([]);
    expect(b.layout.order).toEqual(DEFAULT_SECTION_ORDER);
  });
});

describe("notas", () => {
  it("limita y redondea", () => {
    const r = LLMScoreResultSchema.parse({
      overall: "72",
      keywords: 120,
      format: -3,
      experience: 64.6,
      stack: 50,
      improvements: [{ severity: "ALTA", title: "Algo" }],
    });
    expect([r.overall, r.keywords, r.format, r.experience]).toEqual([72, 100, 0, 65]);
    expect(r.improvements[0].severity).toBe("alta");
    expect(r.improvements[0].items).toEqual([]);
    expect(r.skills_detected).toEqual([]);
  });

  it("falla si falta la nota", () => {
    expect(() => OfferResultSchema.parse({ titulo: "x" })).toThrow();
  });

  it("severidad desconocida → media", () => {
    expect(ImprovementSchema.parse({ severity: "??", title: "t" }).severity).toBe("media");
  });
});
