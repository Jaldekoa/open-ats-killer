/**
 * Lectura de PDF con pdfjs (vía `unpdf`, que funciona en Node y en Workers).
 *
 * Sustituye a pdfplumber: da el texto por líneas con su posición, y las señales
 * de formato (imágenes, tablas, varias columnas) que antes salían de pdfplumber.
 */
import { getDocumentProxy, getResolvedPDFJS } from "unpdf";

/** Un fragmento de texto con su caja, en puntos y con origen arriba a la izquierda. */
export interface PdfWord {
  text: string;
  x0: number;
  x1: number;
  top: number;
  size: number;
}

export interface PdfPage {
  width: number;
  height: number;
  /** Fragmentos tal cual los da pdfjs (un run de texto; puede tener varias palabras). */
  runs: PdfWord[];
  hasImages: boolean;
  hasTables: boolean;
}

export interface PdfLayout {
  pages: PdfPage[];
}

type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** Abre el PDF. pdfjs se queda con el buffer, así que siempre le pasamos una copia. */
export async function readPdfLayout(data: Uint8Array): Promise<PdfLayout> {
  // verbosity 0: pdfjs avisa de fuentes que no necesita para extraer texto.
  const pdf = await getDocumentProxy(new Uint8Array(data), { verbosity: 0 });
  const { OPS } = await getResolvedPDFJS();
  const imageOps = new Set<number>([
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintImageMaskXObject,
    OPS.paintImageXObjectRepeat,
  ]);
  const pages: PdfPage[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const [, , , , , viewTop] = viewport.transform as Matrix;
      const toTop = (yPdf: number) => viewTop - yPdf;

      const content = await page.getTextContent();
      const runs: PdfWord[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        const t = item.transform as Matrix;
        const size = Math.hypot(t[2], t[3]) || item.height || 10;
        runs.push({
          text: item.str,
          x0: t[4],
          x1: t[4] + (item.width || 0),
          top: toTop(t[5]) - size,
          size,
        });
      }

      let hasImages = false;
      let hasTables = false;
      try {
        const ops = await page.getOperatorList();
        hasImages = ops.fnArray.some((fn) => imageOps.has(fn));
        hasTables = detectTableGrid(ops.fnArray, ops.argsArray, OPS);
      } catch {
        /* señales opcionales: si pdfjs falla aquí, el texto sigue valiendo */
      }

      pages.push({ width: viewport.width, height: viewport.height, runs, hasImages, hasTables });
      page.cleanup();
    }
  } finally {
    await pdf.loadingTask.destroy();
  }
  return { pages };
}

interface Segment {
  /** Coordenada fija (y en horizontales, x en verticales). */
  at: number;
  from: number;
  to: number;
}

/**
 * Aproxima `pdfplumber.extract_tables()` (estrategia por líneas): hay tabla si
 * al menos dos líneas verticales cruzan tres o más horizontales, es decir, una
 * rejilla con dos filas o más. Un simple recuadro alrededor de una sección no cuenta.
 */
export function detectTableGrid(
  fnArray: number[],
  argsArray: unknown[],
  OPS: Record<string, number>,
): boolean {
  const horizontal: Segment[] = [];
  const vertical: Segment[] = [];
  const stack: Matrix[] = [];
  let ctm: Matrix = IDENTITY;
  const MIN_LEN = 15;

  const addSegment = (ax: number, ay: number, bx: number, by: number) => {
    const [x1, y1] = apply(ctm, ax, ay);
    const [x2, y2] = apply(ctm, bx, by);
    if (Math.abs(y1 - y2) < 1 && Math.abs(x1 - x2) >= MIN_LEN) {
      horizontal.push({ at: (y1 + y2) / 2, from: Math.min(x1, x2), to: Math.max(x1, x2) });
    } else if (Math.abs(x1 - x2) < 1 && Math.abs(y1 - y2) >= MIN_LEN) {
      vertical.push({ at: (x1 + x2) / 2, from: Math.min(y1, y2), to: Math.max(y1, y2) });
    }
  };

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? IDENTITY;
    else if (fn === OPS.transform) ctm = multiply(ctm, argsArray[i] as Matrix);
    else if (fn === OPS.constructPath) {
      const [, paths] = argsArray[i] as [number, (Float32Array | number[] | null)[]];
      const data = paths?.[0];
      if (!data) continue;
      let cx = 0;
      let cy = 0;
      let sx = 0;
      let sy = 0;
      for (let k = 0; k < data.length; ) {
        const op = data[k++];
        if (op === 0) {
          cx = sx = data[k++];
          cy = sy = data[k++];
        } else if (op === 1) {
          const x = data[k++];
          const y = data[k++];
          addSegment(cx, cy, x, y);
          cx = x;
          cy = y;
        } else if (op === 2) {
          k += 4;
          cx = data[k++];
          cy = data[k++];
        } else if (op === 3) {
          k += 2;
          cx = data[k++];
          cy = data[k++];
        } else if (op === 4) {
          addSegment(cx, cy, sx, sy);
          cx = sx;
          cy = sy;
        } else {
          break; // formato desconocido: mejor no adivinar
        }
      }
    }
  }

  if (horizontal.length < 3 || vertical.length < 2) return false;
  const TOL = 1.5;
  let crossing = 0;
  for (const v of vertical) {
    const hits = horizontal.filter(
      (h) => h.at >= v.from - TOL && h.at <= v.to + TOL && v.at >= h.from - TOL && v.at <= h.to + TOL,
    );
    const rows = new Set(hits.map((h) => Math.round(h.at)));
    if (rows.size >= 3) crossing++;
    if (crossing >= 2) return true;
  }
  return false;
}

/** Parte un run en palabras con su x aproximada (pdfjs da runs, pdfplumber daba palabras). */
export function runWords(run: PdfWord): PdfWord[] {
  const out: PdfWord[] = [];
  const len = run.text.length || 1;
  const charW = (run.x1 - run.x0) / len;
  const re = /\S+/g;
  for (let m = re.exec(run.text); m; m = re.exec(run.text)) {
    const x0 = run.x0 + m.index * charW;
    out.push({ ...run, text: m[0], x0, x1: x0 + m[0].length * charW });
  }
  return out;
}

/**
 * Agrupa fragmentos en líneas (como `extract_text` de pdfplumber): misma altura
 * dentro de `yTol` puntos, de izquierda a derecha, con espacio si hay hueco.
 */
export function groupLines(runs: PdfWord[], yTol = 3): string[] {
  if (!runs.length) return [];
  const ordered = [...runs].sort((a, b) => a.top - b.top || a.x0 - b.x0);
  const rows: PdfWord[][] = [];
  let current: PdfWord[] = [];
  let top: number | null = null;
  for (const r of ordered) {
    if (top === null || Math.abs(r.top - top) <= yTol) {
      current.push(r);
      top ??= r.top;
    } else {
      rows.push(current);
      current = [r];
      top = r.top;
    }
  }
  if (current.length) rows.push(current);

  const lines: string[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x0 - b.x0);
    let line = "";
    let prevEnd: number | null = null;
    for (const r of row) {
      const gap = prevEnd === null ? 0 : r.x0 - prevEnd;
      const needsSpace =
        prevEnd !== null && gap > Math.max(1, r.size * 0.15) && !line.endsWith(" ") && !r.text.startsWith(" ");
      line += (needsSpace ? " " : "") + r.text;
      prevEnd = Math.max(prevEnd ?? r.x1, r.x1);
    }
    const clean = line.replace(/[ \t\u00a0]+/g, " ").trim();
    if (clean) lines.push(clean);
  }
  return lines;
}

/**
 * Fragmentos de una línea separados por huecos grandes: «Empresa ……… 2020 – 2022»
 * son dos fragmentos; una frase normal es uno solo.
 */
function lineSegmentsByLine(runs: PdfWord[], yTol = 3): PdfWord[][][] {
  const words = runs.flatMap(runWords).sort((a, b) => a.top - b.top || a.x0 - b.x0);
  const lines: PdfWord[][] = [];
  for (const w of words) {
    const line = lines.at(-1);
    if (line && Math.abs(line[0].top - w.top) <= yTol) line.push(w);
    else lines.push([w]);
  }
  const out: PdfWord[][][] = [];
  for (const line of lines) {
    line.sort((a, b) => a.x0 - b.x0);
    const segments: PdfWord[][] = [];
    let current: PdfWord[] = [];
    for (const w of line) {
      const prev = current.at(-1);
      if (prev && w.x0 - prev.x1 > Math.max(prev.size, w.size) * 2.5) {
        segments.push(current);
        current = [];
      }
      current.push(w);
    }
    if (current.length) segments.push(current);
    out.push(segments);
  }
  return out;
}

/**
 * ¿Maqueta a varias columnas? Se busca una columna de texto que no empieza en el
 * margen izquierdo, o una barra lateral a la derecha:
 * - Columna interior: ≥ 8 fragmentos que arrancan en la misma x (alineados a la
 *   izquierda), lejos del margen, con al menos 5 de texto corrido (≥ 30 caracteres).
 *   Las líneas centradas (nombre, contacto) empiezan cada una en una x distinta y
 *   no forman columna, y una rejilla corta etiqueta/valor («Lenguajes: Java, …»)
 *   se queda por debajo del umbral.
 * - Barra lateral derecha: ≥ 5 fragmentos largos que acaban antes de media página
 *   con otro bloque a su derecha en la misma línea.
 * Las fechas o ciudades alineadas a la derecha de una plantilla de una columna son
 * cortas y no cuentan. (La versión Python contaba palabras sueltas en cada mitad
 * y las confundía con una segunda columna.)
 */
export function looksMulticolumn(page: PdfPage): boolean {
  const width = page.width || 1;
  const LONG = 30;
  const ALIGN_TOL = 2;
  const inner: { x0: number; long: boolean }[] = [];
  let rightSidebar = 0;
  for (const segs of lineSegmentsByLine(page.runs)) {
    segs.forEach((seg, i) => {
      const chars = seg.map((w) => w.text).join(" ").length;
      const x0 = seg[0].x0;
      const x1 = seg.at(-1)!.x1;
      if (x0 > width * 0.25 && chars >= 12) inner.push({ x0, long: chars >= LONG });
      if (chars >= LONG && x1 < width * 0.62 && i < segs.length - 1) rightSidebar++;
    });
  }
  if (rightSidebar >= 5) return true;
  for (const { x0 } of inner) {
    const aligned = inner.filter((s) => Math.abs(s.x0 - x0) <= ALIGN_TOL);
    if (aligned.length >= 8 && aligned.filter((s) => s.long).length >= 5) return true;
  }
  return false;
}
