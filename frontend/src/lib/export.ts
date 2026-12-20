import { CV_SHEET_CSS } from "./cvSheetCss";
import { A4_HEIGHT_PX, A4_WIDTH_PX, paginateSheet, waitForImages } from "./paginate";
import { flattenSkills, isSectionVisible, normalizeLayout } from "./types";
import type { CVData } from "./types";
import { SECTION_LABELS } from "./sections";

function range(start: string, end: string, actual: boolean): string {
  const b = actual ? "Present" : end;
  if (!start && !b) return "";
  return [start, b].filter(Boolean).join(" – ");
}

export function toMarkdown(cv: CVData): string {
  const p = cv.personalInfo;
  const contact = [p.email, p.telefono, p.ubicacion, p.linkedin, p.website].filter(Boolean).join(" | ");
  const labels = SECTION_LABELS.es;
  const lines: string[] = [`# ${p.nombre || "CV"}`, ""];
  if (p.cargo) lines.push(`**${p.cargo}**`, "");
  if (contact) lines.push(contact, "");

  const layout = normalizeLayout(cv.layout);
  for (const id of layout.order) {
    if (!isSectionVisible(cv, id)) continue;
    if (id === "resumen" && cv.resumen) {
      lines.push(`## ${labels.resumen}`, "", cv.resumen, "");
    }
    if (id === "habilidades" && flattenSkills(cv).length) {
      const h = cv.habilidades;
      lines.push(`## ${labels.habilidades}`, "");
      if (h.languages.length) lines.push(`- **Lenguajes:** ${h.languages.join(", ")}`);
      if (h.frameworks.length) lines.push(`- **Frameworks:** ${h.frameworks.join(", ")}`);
      if (h.databases.length) lines.push(`- **Bases de datos:** ${h.databases.join(", ")}`);
      if (h.tools.length) lines.push(`- **Tecnologías:** ${h.tools.join(", ")}`);
      if (h.practices.length) lines.push(`- **Prácticas:** ${h.practices.join(", ")}`);
      lines.push("");
    }
    if (id === "experiencia" && cv.experiencia.length) {
      lines.push(`## ${labels.experiencia}`, "");
      for (const job of cv.experiencia) {
        lines.push(`### ${job.empresa}`);
        lines.push(
          `*${[job.cargo, job.ubicacion].filter(Boolean).join(" · ")}* · ${range(job.fechaInicio, job.fechaFin, job.actual)}`,
        );
        lines.push("");
        for (const b of job.bullets.filter(Boolean)) lines.push(`- ${b}`);
        lines.push("");
      }
    }
    if (id === "proyectos" && cv.proyectos.length) {
      lines.push(`## ${labels.proyectos}`, "");
      for (const pr of cv.proyectos) {
        lines.push(`### ${pr.nombre}${pr.url ? ` · ${pr.url}` : ""}`);
        if (pr.descripcion) lines.push(pr.descripcion);
        lines.push("");
      }
    }
    if (id === "educacion" && cv.educacion.length) {
      lines.push(`## ${labels.educacion}`, "");
      for (const ed of cv.educacion) {
        lines.push(`### ${ed.institucion}`);
        lines.push(`${[ed.titulo, ed.campo].filter(Boolean).join(" — ")} · ${range(ed.fechaInicio, ed.fechaFin, false)}`);
        for (const l of ed.logros.filter(Boolean)) lines.push(`- ${l}`);
        lines.push("");
      }
    }
    if (id === "certificados" && cv.certificados.length) {
      lines.push(`## ${labels.certificados}`, "");
      for (const c of cv.certificados) {
        lines.push(`- **${c.nombre}**${c.emisor ? ` — ${c.emisor}` : ""}${c.fecha ? ` (${c.fecha})` : ""}${c.url ? ` ${c.url}` : ""}`);
      }
      lines.push("");
    }
    if (id === "idiomas" && cv.idiomas.length) {
      lines.push(`## ${labels.idiomas}`, "");
      lines.push(
        cv.idiomas
          .filter((i) => i.idioma)
          .map((i) => (i.nivel ? `${i.idioma}: ${i.nivel}` : i.idioma))
          .join(" · "),
      );
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function downloadMarkdown(cv: CVData): void {
  const name = (cv.personalInfo.nombre || "cv").replace(/\s+/g, "-").toLowerCase();
  const blob = new Blob([toMarkdown(cv)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

function pageFontFaces(): string {
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(list)) if (rule instanceof CSSFontFaceRule) rules.push(rule.cssText);
  }
  return rules.join("\n");
}

export const PRINT_CSS = `
@page { size: A4; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.cv-sheet-page {
  height: 296.9mm !important;
  min-height: 0 !important;
  max-height: 296.9mm !important;
  box-shadow: none !important;
  break-after: page;
  page-break-after: always;
}
.cv-sheet-page:last-child { break-after: auto; page-break-after: auto; }
`;

export async function downloadPDF(cv: CVData): Promise<void> {
  const live = document.querySelector<HTMLElement>(".cv-sheet-source") || document.querySelector<HTMLElement>(".cv-sheet");
  if (!live) throw new Error("No se encontró la hoja del CV.");

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${A4_WIDTH_PX}px;height:${A4_HEIGHT_PX}px;border:0;background:#fff;`;
  document.body.appendChild(iframe);

  let removeLater = false;
  try {
    const idoc = iframe.contentDocument;
    const iwin = iframe.contentWindow;
    if (!idoc || !iwin) throw new Error("No se pudo preparar la hoja de impresión.");
    const name = (cv.personalInfo.nombre || "cv").replace(/\s+/g, "-");
    idoc.open();
    idoc.write(`<!doctype html><html lang="es"><head>
      <meta charset="utf-8" />
      <title>${escapeHtml(name)}</title>
      <style>${pageFontFaces()} ${CV_SHEET_CSS} ${PRINT_CSS}</style>
    </head><body></body></html>`);
    idoc.close();

    const clone = live.cloneNode(true) as HTMLElement;
    clone.classList.remove("cv-sheet-page");
    clone.classList.remove("cv-sheet-source");
    clone.style.transform = "none";
    clone.style.position = "static";
    clone.style.left = "auto";
    clone.style.minHeight = "297mm";
    clone.style.height = "auto";
    clone.style.maxHeight = "none";
    clone.style.overflow = "visible";
    clone.style.boxShadow = "none";
    clone.style.width = "210mm";
    clone.style.pointerEvents = "none";
    idoc.body.appendChild(clone);

    await waitForStylesheets(idoc);
    if (idoc.fonts?.ready) await idoc.fonts.ready;
    await waitForImages(clone);
    await new Promise((r) => setTimeout(r, 80));

    const pages = paginateSheet(clone, idoc);
    clone.remove();
    if (!pages.length) throw new Error("No se pudo paginar el CV.");
    for (const page of pages) {
      page.style.boxShadow = "none";
      idoc.body.appendChild(page);
    }
    await waitForImages(idoc.body);

    removeLater = true;
    const cleanup = () => iframe.remove();
    iwin.addEventListener("afterprint", () => setTimeout(cleanup, 0), { once: true });
    setTimeout(cleanup, 5 * 60_000);
    iwin.focus();
    iwin.print();
  } finally {
    if (!removeLater) iframe.remove();
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
}

function waitForStylesheets(doc: Document): Promise<void> {
  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  return Promise.all(
    links.map(
      (link) =>
        new Promise<void>((resolve) => {
          if (link.sheet) return resolve();
          link.addEventListener("load", () => resolve(), { once: true });
          link.addEventListener("error", () => resolve(), { once: true });
          setTimeout(resolve, 3000);
        }),
    ),
  ).then(() => undefined);
}
