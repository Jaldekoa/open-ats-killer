import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import { CV_SHEET_CSS } from "./cvSheetCss";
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

function waitForImages(root: ParentNode): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
    ),
  ).then(() => undefined);
}

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Source+Sans+3:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap";

/** Genera un PDF A4 solo con la hoja del CV (no la web). */
export async function downloadPDF(cv: CVData): Promise<void> {
  const live = document.querySelector<HTMLElement>(".cv-sheet");
  if (!live) throw new Error("No se encontró la hoja del CV.");

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:1400px;border:0;background:#fff;";
  document.body.appendChild(iframe);

  try {
    const idoc = iframe.contentDocument;
    if (!idoc) throw new Error("No se pudo preparar la hoja de impresión.");
    idoc.open();
    idoc.write(`<!doctype html><html><head>
      <meta charset="utf-8" />
      <link rel="stylesheet" href="${FONT_HREF}" />
      <style>html,body{margin:0;padding:0;background:#fff;} ${CV_SHEET_CSS}</style>
    </head><body></body></html>`);
    idoc.close();

    const clone = live.cloneNode(true) as HTMLElement;
    clone.style.transform = "none";
    clone.style.minHeight = "auto";
    clone.style.boxShadow = "none";
    clone.style.width = "210mm";
    idoc.body.appendChild(clone);

    if (idoc.fonts?.ready) await idoc.fonts.ready;
    await waitForImages(clone);
    await new Promise((r) => setTimeout(r, 80));

    const width = clone.scrollWidth || 794;
    const height = clone.scrollHeight || clone.offsetHeight;
    iframe.style.height = `${height + 8}px`;

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      width,
      height,
      windowWidth: width,
      windowHeight: height,
    });

    const pageW = 210;
    const pageH = 297;
    const imgW = pageW;
    const imgH = (canvas.height * imgW) / canvas.width;
    const img = canvas.toDataURL("image/jpeg", 0.95);

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    let remaining = imgH;
    let offset = 0;
    pdf.addImage(img, "JPEG", 0, offset, imgW, imgH);
    remaining -= pageH;
    // Evita una segunda página en blanco por un par de milímetros de más.
    while (remaining > 8) {
      offset -= pageH;
      pdf.addPage();
      pdf.addImage(img, "JPEG", 0, offset, imgW, imgH);
      remaining -= pageH;
    }

    const name = (cv.personalInfo.nombre || "cv").replace(/\s+/g, "-");
    pdf.save(`${name}.pdf`);
  } finally {
    iframe.remove();
  }
}
