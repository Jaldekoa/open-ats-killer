import { CVDataSchema } from "@open-ats-killer/shared";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { loadSettings } from "../src/config";
import { ApiError } from "../src/errors";
import { parseDocx } from "../src/parsers/docx";
import { kindOf, parseUpload } from "../src/parsers/index";
import { parseLinkedInPdf } from "../src/parsers/linkedin-pdf";
import { parsePdf } from "../src/parsers/pdf";
import { parseText } from "../src/parsers/text";
import { computeStats } from "../src/scoring/stats";
import {
  boxedPdf,
  helloPdf,
  imageOnlyPdf,
  imagePdf,
  linkedinLikePdf,
  sidebarPdf,
  singleColumnWithDatesPdf,
  tablePdf,
  twoColumnPdf,
} from "./fixtures/make-pdf";

const enc = new TextEncoder();
const settings = loadSettings({});

describe("kindOf", () => {
  it("por extensión y por MIME", () => {
    expect(kindOf("cv.pdf", "application/octet-stream")).toBe("pdf");
    expect(kindOf("cv.PDF", "")).toBe("pdf");
    expect(kindOf("cv.docx", "")).toBe("docx");
    expect(kindOf("notes.txt", "text/plain")).toBe("txt");
    expect(kindOf("cv.md", "")).toBe("md");
    expect(kindOf("cv.markdown", "")).toBe("md");
    expect(kindOf("file.bin", "application/pdf")).toBe("pdf");
    expect(kindOf("file.bin", "application/zip")).toBe("");
  });
});

describe("parsePdf", () => {
  it("extrae el texto", async () => {
    const { text, signals } = await parsePdf(helloPdf());
    expect(text).toContain("Lucia Navarro");
    expect(text).toContain("Python");
    expect(signals.file_type).toBe("pdf");
    expect(signals.page_count).toBe(1);
    expect(["good", "poor"]).toContain(signals.extraction_quality);
    expect(signals.char_count).toBeGreaterThan(20);
    expect(signals.has_tables).toBe(false);
    expect(signals.has_images).toBe(false);
  });

  it("rechaza bytes que no son PDF", async () => {
    const { text, signals } = await parsePdf(enc.encode("this is not a pdf"));
    expect(text).toBe("");
    expect(signals.extraction_quality).toBe("empty");
  });

  it("detecta tablas con rejilla y no confunde un recuadro", async () => {
    const table = await parsePdf(tablePdf());
    expect(table.signals.has_tables).toBe(true);
    expect(table.text).toContain("Empresa Cargo");
    expect((await parsePdf(boxedPdf())).signals.has_tables).toBe(false);
  });

  it("detecta imágenes", async () => {
    expect((await parsePdf(imagePdf())).signals.has_images).toBe(true);
  });

  it("detecta varias columnas", async () => {
    expect((await parsePdf(twoColumnPdf())).signals.has_multi_column).toBe(true);
    expect((await parsePdf(sidebarPdf())).signals.has_multi_column).toBe(true);
    expect((await parsePdf(linkedinLikePdf())).signals.has_multi_column).toBe(true);
    expect((await parsePdf(helloPdf())).signals.has_multi_column).toBe(false);
  });

  it("fechas alineadas a la derecha no son una segunda columna", async () => {
    expect((await parsePdf(singleColumnWithDatesPdf())).signals.has_multi_column).toBe(false);
  });
});

describe("parseText", () => {
  it("markdown y txt", () => {
    const md = parseText(enc.encode("# Ana Perez\n\nBackend engineer con Python y FastAPI.\n"), "md");
    expect(md.text).toContain("Ana Perez");
    expect(md.signals.file_type).toBe("md");
    expect(md.signals.extraction_quality).not.toBe("empty");

    const txt = parseText(enc.encode("Curriculum de Ana Perez, Python, Docker."), "txt");
    expect(txt.text).toContain("Ana Perez");
    expect(txt.signals.file_type).toBe("txt");
  });

  it("bytes inválidos no rompen", () => {
    expect(parseText(new Uint8Array([0x41, 0xff, 0x42]), "txt").text).toBe("A\uFFFDB");
  });
});

async function makeDocx(paragraphs: string[], table?: string[][]): Promise<Uint8Array> {
  const p = (t: string) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  const tbl = table
    ? `<w:tbl>${table.map((row) => `<w:tr>${row.map((c) => `<w:tc>${p(c)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`
    : "";
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.map(p).join("")}${tbl}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}

describe("parseDocx", () => {
  it("extrae párrafos", async () => {
    const { text, signals } = await parseDocx(
      await makeDocx(["Ana Perez", "Backend Engineer. Python, FastAPI, PostgreSQL y Docker."]),
    );
    expect(text).toContain("Ana Perez");
    expect(text).toContain("FastAPI");
    expect(signals.file_type).toBe("docx");
    expect(signals.extraction_quality).not.toBe("empty");
    expect(signals.has_tables).toBe(false);
  });

  it("detecta tablas y lee sus celdas", async () => {
    const { text, signals } = await parseDocx(await makeDocx(["Ana"], [["Empresa", "Cargo"], ["Acme", "Dev"]]));
    expect(signals.has_tables).toBe(true);
    expect(text.split("\n")).toEqual(["Ana", "Empresa", "Cargo", "Acme", "Dev"]);
  });
});

describe("parseUpload", () => {
  const file = (bytes: Uint8Array | string, name: string, type = "") =>
    new File([(typeof bytes === "string" ? enc.encode(bytes) : bytes) as BlobPart], name, { type });

  it("rechaza .doc, formatos raros, vacíos y archivos grandes", async () => {
    await expect(parseUpload(file("x", "cv.doc"), settings)).rejects.toMatchObject({ status: 400 });
    await expect(parseUpload(file("x", "cv.exe"), settings)).rejects.toMatchObject({ status: 400 });
    await expect(parseUpload(file("", "cv.txt"), settings)).rejects.toMatchObject({ status: 400 });
    const small = loadSettings({ MAX_UPLOAD_MB: "0.000001" });
    await expect(parseUpload(file("hola mundo", "cv.txt"), small)).rejects.toBeInstanceOf(ApiError);
  });

  it("PDF sin texto → 422", async () => {
    await expect(parseUpload(file("not a pdf", "cv.pdf"), settings)).rejects.toMatchObject({ status: 422 });
  });

  it("PDF solo de imágenes → 422 explicando cómo regenerarlo", async () => {
    const err = await parseUpload(file(imageOnlyPdf(), "cv.pdf", "application/pdf"), settings).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.detail).toMatch(/solo una imagen/);
    expect(err.detail).toMatch(/Descargar PDF/);
  });

  it("parsea un PDF subido", async () => {
    const { text } = await parseUpload(file(helloPdf(), "cv.pdf", "application/pdf"), settings);
    expect(text).toContain("FastAPI");
  });
});

describe("parseLinkedInPdf", () => {
  it("separa la barra lateral del extracto", async () => {
    const text = await parseLinkedInPdf(linkedinLikePdf());
    expect(text).toContain("## Nombre\nAna Perez Gomez");
    expect(text).toContain("## Titular\nBackend Engineer | Python/FastAPI/PostgreSQL");
    expect(text).toContain("## Ubicación\nBilbao, Pais Vasco, Espana");

    const about = text.split("## Extracto / About")[1].split("## ")[0];
    expect(about).toContain("I learned to program");
    expect(about).toContain("people. Now I lead");
    expect(about).not.toContain("Extensiones de Chrome");
    expect(about).not.toContain("Programacion de aplicaciones");

    expect(text).toContain("## Contacto\nana.perez@example.com");
    expect(text).toContain("Extensiones de Chrome");
    expect(text).toContain("## Aptitudes");
    expect(text).toContain("## Certificaciones\nAWS Fundamentals");
    expect(text).toContain("## Experiencia\nAcme Corp\nSenior Backend Engineer");
    expect(text).not.toContain("Page 1 of 1");
  });

  it("si no parece LinkedIn, devuelve el texto plano", async () => {
    expect(await parseLinkedInPdf(helloPdf())).toContain("Lucia Navarro");
  });
});

describe("computeStats", () => {
  it("cuenta palabras y páginas, no es una nota", () => {
    const cv = CVDataSchema.parse({
      personalInfo: { nombre: "Ana Pérez", cargo: "Backend", email: "ana@example.com" },
      experiencia: [{ empresa: "Acme", cargo: "Backend", fechaInicio: "2020", actual: true, bullets: ["Ship Python"] }],
      habilidades: { languages: ["Python"], tools: ["Docker", "docker"] },
    });
    const stats = computeStats(cv);
    expect(stats.words).toBeGreaterThan(5);
    expect(stats.pages).toBe(1);
    expect(stats.keyword_density).toBeGreaterThan(0);
    expect(computeStats(cv, { ...FS, file_type: "pdf", page_count: 3 }).pages).toBe(3);
    expect(computeStats(cv, { ...FS, file_type: "edited", page_count: 3 }).pages).toBe(1);
  });
});

const FS = {
  file_type: "pdf",
  page_count: 0,
  has_tables: false,
  has_images: false,
  has_multi_column: false,
  char_count: 0,
  extraction_quality: "good" as const,
};
