/**
 * Generador mínimo de PDFs para los tests: texto en posiciones fijas, líneas
 * y una imagen inline opcional. Así no hace falta versionar PDFs reales (que
 * suelen tener datos personales).
 */

export interface PdfText {
  x: number;
  /** Altura desde arriba de la página, en puntos (como `top` en pdfplumber). */
  top: number;
  text: string;
  size?: number;
}

export interface PdfLine {
  x1: number;
  top1: number;
  x2: number;
  top2: number;
}

export interface PdfPageSpec {
  texts?: PdfText[];
  lines?: PdfLine[];
  /** Rectángulos (x, top, ancho, alto) trazados con `re`. */
  rects?: [number, number, number, number][];
  image?: boolean;
}

const W = 612;
const H = 792;

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function latin1(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    out[i] = c < 256 ? c : 63;
  }
  return out;
}

function pageStream(spec: PdfPageSpec): string {
  const ops: string[] = [];
  for (const t of spec.texts ?? []) {
    const size = t.size ?? 10;
    ops.push(`BT /F1 ${size} Tf ${t.x} ${H - t.top - size} Td (${esc(t.text)}) Tj ET`);
  }
  for (const l of spec.lines ?? []) {
    ops.push(`0.5 w ${l.x1} ${H - l.top1} m ${l.x2} ${H - l.top2} l S`);
  }
  for (const [x, top, w, h] of spec.rects ?? []) {
    ops.push(`0.5 w ${x} ${H - top - h} ${w} ${h} re S`);
  }
  if (spec.image) {
    ops.push("q 40 0 0 40 500 700 cm BI /W 2 /H 2 /CS /G /BPC 8 ID \u0000\u00ff\u00ff\u0000 EI Q");
  }
  return ops.join("\n");
}

export function makePdf(pages: PdfPageSpec[]): Uint8Array {
  // 1: catálogo, 2: páginas, 3: fuente, luego (página, contenido) por cada página.
  const objects: string[] = [];
  const kids: number[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  let next = 4;
  for (const spec of pages) {
    const pageId = next++;
    const contentId = next++;
    kids.push(pageId);
    const stream = pageStream(spec);
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${contentId} 0 R ` +
      `/Resources << /Font << /F1 3 0 R >> >> >>`;
    objects[contentId] = `<< /Length ${latin1(stream).length} >>\nstream\n${stream}\nendstream`;
  }
  objects[2] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = latin1(out).length;
    out += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = latin1(out).length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return latin1(out);
}

export function helloPdf(text = "Lucia Navarro Backend Engineer Python FastAPI PostgreSQL"): Uint8Array {
  return makePdf([{ texts: [{ x: 50, top: 80, text, size: 12 }] }]);
}

/** Imita el «Guardar en PDF» de LinkedIn: barra izquierda (x<200) y cuerpo a la derecha. */
export function linkedinLikePdf(): Uint8Array {
  const left: PdfText[] = [
    { x: 30, top: 60, text: "Contactar", size: 13 },
    { x: 30, top: 80, text: "ana.perez@example.com" },
    { x: 30, top: 94, text: "www.linkedin.com/in/anaperez" },
    { x: 30, top: 130, text: "Aptitudes principales", size: 13 },
    { x: 30, top: 150, text: "Extensiones de Chrome" },
    { x: 30, top: 164, text: "Programacion de aplicaciones" },
    { x: 30, top: 178, text: "FastAPI" },
    { x: 30, top: 214, text: "Certifications", size: 13 },
    { x: 30, top: 234, text: "AWS Fundamentals" },
  ];
  const right: PdfText[] = [
    { x: 220, top: 60, text: "Ana Perez Gomez", size: 22 },
    { x: 220, top: 92, text: "Backend Engineer | Python / FastAPI /" },
    { x: 220, top: 106, text: "PostgreSQL" },
    { x: 220, top: 124, text: "Bilbao, Pais Vasco, Espana" },
    { x: 220, top: 160, text: "Extracto", size: 15 },
    { x: 220, top: 182, text: "I learned to program building small tools for my family business." },
    { x: 220, top: 196, text: "Since then I have shipped APIs used by thousands of people.Now I" },
    { x: 220, top: 210, text: "lead a small back-end team." },
    { x: 220, top: 246, text: "Experiencia", size: 15 },
    { x: 220, top: 268, text: "Acme Corp" },
    { x: 220, top: 282, text: "Senior Backend Engineer" },
    { x: 220, top: 296, text: "enero de 2021 - Present (4 anos)" },
    { x: 220, top: 332, text: "Educacion", size: 15 },
    { x: 220, top: 354, text: "Universidad del Pais Vasco" },
    { x: 220, top: 368, text: "Grado en Ingenieria Informatica (2014 - 2018)" },
    { x: 280, top: 760, text: "Page 1 of 1" },
  ];
  return makePdf([{ texts: [...left, ...right] }]);
}

/** Tabla de 3 filas × 2 columnas con rejilla dibujada. */
export function tablePdf(): Uint8Array {
  const lines: PdfLine[] = [];
  for (const top of [100, 130, 160, 190]) lines.push({ x1: 50, top1: top, x2: 450, top2: top });
  for (const x of [50, 250, 450]) lines.push({ x1: x, top1: 100, x2: x, top2: 190 });
  return makePdf([
    {
      texts: [
        { x: 60, top: 110, text: "Empresa" },
        { x: 260, top: 110, text: "Cargo" },
        { x: 60, top: 140, text: "Acme" },
        { x: 260, top: 140, text: "Backend" },
        { x: 60, top: 170, text: "Globex" },
        { x: 260, top: 170, text: "Frontend" },
      ],
      lines,
    },
  ]);
}

/** Un recuadro decorativo alrededor del nombre: no es una tabla. */
export function boxedPdf(): Uint8Array {
  return makePdf([{ texts: [{ x: 60, top: 60, text: "Ana Perez" }], rects: [[50, 50, 300, 40]] }]);
}

/** Como los PDFs que exportaba el editor antes: solo una imagen, sin capa de texto. */
export function imageOnlyPdf(): Uint8Array {
  return makePdf([{ image: true }, { image: true }]);
}

export function imagePdf(): Uint8Array {
  return makePdf([{ texts: [{ x: 60, top: 60, text: "Ana Perez con foto" }], image: true }]);
}

/** CV a dos columnas con bastante texto en cada una. */
export function twoColumnPdf(): Uint8Array {
  const texts: PdfText[] = [];
  for (let i = 0; i < 12; i++) {
    texts.push({ x: 40, top: 80 + i * 16, text: `Habilidad numero ${i} con Python y Django` });
    texts.push({ x: 340, top: 80 + i * 16, text: `Logro ${i} en la empresa Acme Corp con APIs` });
  }
  return makePdf([{ texts }]);
}

/** Barra lateral izquierda con skills cortas y cuerpo largo al lado. */
export function sidebarPdf(): Uint8Array {
  const texts: PdfText[] = [];
  const skills = ["Python", "Docker", "Kafka", "SQL", "Git", "AWS", "Linux", "Go"];
  for (let i = 0; i < 12; i++) {
    if (skills[i]) texts.push({ x: 30, top: 80 + i * 16, text: skills[i] });
    texts.push({ x: 220, top: 80 + i * 16, text: `Desarrolle servicios de pagos ${i} con Python y Kafka para Acme` });
  }
  return makePdf([{ texts }]);
}

/** Plantilla de una columna: empresa a la izquierda, fechas y ciudad alineadas a la derecha. */
export function singleColumnWithDatesPdf(): Uint8Array {
  const texts: PdfText[] = [{ x: 240, top: 40, text: "Ana Perez Gomez", size: 18 }];
  for (let job = 0; job < 6; job++) {
    const top = 80 + job * 100;
    texts.push({ x: 50, top, text: `Empresa ${job} S.L.` });
    texts.push({ x: 470, top, text: "Enero de 2020 - Actualidad" });
    texts.push({ x: 50, top: top + 14, text: "Backend Engineer" });
    texts.push({ x: 500, top: top + 14, text: "Madrid, Espana" });
    for (let b = 0; b < 3; b++) {
      texts.push({
        x: 60,
        top: top + 30 + b * 14,
        text: "Disene e implemente APIs REST con Python, FastAPI y PostgreSQL para miles de usuarios.",
      });
    }
  }
  return makePdf([{ texts }]);
}
