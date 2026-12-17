import { decodeEntities } from "./docx";
import { parsePdf } from "./pdf";
import { groupLines, readPdfLayout, runWords, type PdfWord } from "./pdf-layout";

/** Frontera entre la barra izquierda y el cuerpo en el PDF «Guardar en PDF» de LinkedIn (puntos). */
const SPLIT_X = 200;
const Y_TOL = 3.5;
const PAGE_RE = /^Page\s+\d+\s+of\s+\d+\s*$/i;

const RIGHT_HEADERS: Record<string, string> = {
  extracto: "extracto",
  about: "extracto",
  summary: "extracto",
  experiencia: "experiencia",
  experience: "experiencia",
  educación: "educacion",
  educacion: "educacion",
  education: "educacion",
};

const LEFT_HEADERS: Record<string, string> = {
  contactar: "contacto",
  contact: "contacto",
  "aptitudes principales": "aptitudes",
  "top skills": "aptitudes",
  certifications: "certificaciones",
  certificaciones: "certificaciones",
};

/**
 * Reconstruye el PDF oficial de LinkedIn por columnas.
 *
 * El extractor por defecto mezcla la barra izquierda (aptitudes, certificados)
 * con el extracto. Aquí van en bloques etiquetados para el modelo.
 */
export async function parseLinkedInPdf(data: Uint8Array): Promise<string> {
  const { left, right } = await columnLines(data);
  if (right.length < 4) {
    const { text } = await parsePdf(data);
    return clean(text);
  }

  const sectionsRight = splitHeaders(right, RIGHT_HEADERS);
  const sectionsLeft = splitHeaders(left, LEFT_HEADERS);

  const { name, headline, location } = headerBlock(sectionsRight._pre ?? []);
  const blocks = [
    "# Perfil LinkedIn (PDF export, columnas ya separadas)",
    sec("Nombre", name),
    sec("Titular", headline),
    sec("Ubicación", location),
    sec("Contacto", joinKeepLines(sectionsLeft.contacto ?? [])),
    sec("Extracto / About", joinParagraph(sectionsRight.extracto ?? [])),
    sec("Experiencia", joinKeepLines(sectionsRight.experiencia ?? [])),
    sec("Educación", joinKeepLines(sectionsRight.educacion ?? [])),
    sec(
      "Aptitudes del PDF (sidebar de LinkedIn; suelen ser etiquetas genéricas, no el stack real)",
      joinKeepLines(sectionsLeft.aptitudes ?? []),
    ),
    sec("Certificaciones", joinKeepLines(sectionsLeft.certificaciones ?? [])),
  ];
  return `${blocks.filter(Boolean).join("\n\n").trim()}\n`;
}

async function columnLines(data: Uint8Array): Promise<{ left: string[]; right: string[] }> {
  const layout = await readPdfLayout(data);
  const left: string[] = [];
  const right: string[] = [];
  for (const page of layout.pages) {
    const words: PdfWord[] = page.runs.flatMap(runWords);
    left.push(...lines(words.filter((w) => w.x0 < SPLIT_X)));
    right.push(...lines(words.filter((w) => w.x0 >= SPLIT_X)));
  }
  const notPage = (ln: string) => !PAGE_RE.test(ln);
  return { left: left.filter(notPage), right: right.filter(notPage) };
}

function lines(words: PdfWord[]): string[] {
  return groupLines(words, Y_TOL).map(clean).filter(Boolean);
}

function splitHeaders(input: string[], table: Record<string, string>): Record<string, string[]> {
  const sections: Record<string, string[]> = { _pre: [] };
  let current = "_pre";
  for (const line of input) {
    const key = table[normHeader(line)];
    if (key) {
      current = key;
      sections[current] ??= [];
      continue;
    }
    (sections[current] ??= []).push(line);
  }
  return sections;
}

function normHeader(line: string): string {
  return line.replace(/\s+/g, " ").trim().toLowerCase();
}

function headerBlock(input: string[]): { name: string; headline: string; location: string } {
  const body = input.filter((ln) => ln.trim());
  if (!body.length) return { name: "", headline: "", location: "" };
  const name = body[0];
  let rest = body.slice(1);
  let location = "";
  const last = rest.at(-1);
  if (last !== undefined && !last.includes("|") && last.length < 70) {
    location = last;
    rest = rest.slice(0, -1);
  }
  const headline = clean(rest.join(" "))
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ");
  return { name, headline, location };
}

function joinParagraph(input: string[]): string {
  return clean(
    input
      .map((ln) => ln.trim())
      .filter(Boolean)
      .join(" "),
  )
    .replace(/-\s+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/(?<![A-ZÁÉÍÓÚÑ])\.([A-ZÁÉÍÓÚÑ])/g, ". $1");
}

function joinKeepLines(input: string[]): string {
  return input
    .filter((ln) => ln.trim())
    .map(clean)
    .join("\n");
}

function sec(title: string, body: string): string {
  const b = (body || "").trim();
  return b ? `## ${title}\n${b}` : "";
}

export function clean(text: string): string {
  return decodeEntities(text || "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}
