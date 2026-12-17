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

/** Igual que `_looks_multicolumn` de la versión Python. */
export function looksMulticolumn(page: PdfPage): boolean {
  const words = page.runs.flatMap(runWords);
  if (words.length < 30) return false;
  const width = page.width || 1;
  const left = words.filter((w) => w.x0 < width * 0.42).length;
  const right = words.filter((w) => w.x0 > width * 0.52).length;
  if (left < 15 || right < 15) return false;
  return Math.min(left, right) / Math.max(left, right) > 0.35;
}
