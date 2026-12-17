import { type ReactNode } from "react";
import { SKILL_LABELS, SECTION_LABELS } from "../lib/sections";
import {
  flattenSkills,
  isSectionVisible,
  normalizeLayout,
  type CVData,
  type CvLang,
  type SectionId,
  type SkillGroups,
} from "../lib/types";

function range(start: string, end: string, actual: boolean): string {
  const b = actual ? (start ? "Present" : "") : end;
  if (!start && !b) return "";
  return [start, b].filter(Boolean).join(" – ");
}

function splitName(full: string): { first: string; rest: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length < 2) return { first: full, rest: "" };
  return { first: parts[0], rest: parts.slice(1).join(" ") };
}

const SKILL_KEYS: (keyof SkillGroups)[] = ["languages", "frameworks", "databases", "tools", "practices"];

export default function CVDocument({
  cv,
  foto,
  lang,
}: {
  cv: CVData;
  foto?: string;
  lang: CvLang;
}) {
  const p = cv.personalInfo;
  const picture = foto || p.foto || "";
  const { first, rest } = splitName(p.nombre || "Tu nombre");
  const contact = [p.email, p.telefono, p.ubicacion, p.linkedin, p.website].filter(Boolean).join("  |  ");
  const labels = SECTION_LABELS[lang];
  const skillLabels = SKILL_LABELS[lang];
  const layout = normalizeLayout(cv.layout);

  return (
    <>
      <header className={picture ? "cv-header" : "cv-header is-plain"}>
        {picture && <img src={picture} alt="" className="cv-photo" />}
        <div className="cv-header-text">
          <h1 className="cv-name">
            {first}
            {rest ? <span className="cv-name-rest"> {rest}</span> : null}
          </h1>
          {p.cargo && <p className="cv-role">{p.cargo}</p>}
          {contact && <p className="cv-contact">{contact}</p>}
        </div>
      </header>

      {layout.order.map((id) => {
        if (!isSectionVisible(cv, id)) return null;
        return <SectionBlock key={id} id={id} cv={cv} title={labels[id]} skillLabels={skillLabels} />;
      })}
    </>
  );
}

function Line({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <div className="cv-line">
      <div className="cv-line-left">{left}</div>
      {right ? <div className="cv-line-right">{right}</div> : null}
    </div>
  );
}

function SectionBlock({
  id,
  cv,
  title,
  skillLabels,
}: {
  id: SectionId;
  cv: CVData;
  title: string;
  skillLabels: Record<string, string>;
}) {
  if (id === "resumen") {
    if (!cv.resumen.trim()) return null;
    return (
      <CvSection title={title}>
        <p className="cv-desc">{cv.resumen}</p>
      </CvSection>
    );
  }

  if (id === "habilidades") {
    if (!flattenSkills(cv).length) return null;
    return (
      <CvSection title={title}>
        <table className="cv-skills">
          <tbody>
            {SKILL_KEYS.filter((k) => cv.habilidades[k].length).map((k) => (
              <tr key={k}>
                <td>{skillLabels[k]}</td>
                <td>{cv.habilidades[k].join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CvSection>
    );
  }

  if (id === "experiencia") {
    if (!cv.experiencia.length) return null;
    return (
      <CvSection title={title}>
        {cv.experiencia.map((job) => (
          <div key={job.id} className="cv-item">
            <Line left={<h3>{job.empresa || "Empresa"}</h3>} right={range(job.fechaInicio, job.fechaFin, job.actual)} />
            {(job.cargo || job.ubicacion) && (
              <Line left={job.cargo ? <p className="cv-muted">{job.cargo}</p> : <span />} right={job.ubicacion} />
            )}
            {job.bullets.filter(Boolean).length > 0 && (
              <ul>
                {job.bullets.filter(Boolean).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </CvSection>
    );
  }

  if (id === "proyectos") {
    if (!cv.proyectos.length) return null;
    return (
      <CvSection title={title}>
        {cv.proyectos.map((pr) => (
          <div key={pr.id} className="cv-item">
            <Line left={<h3>{pr.nombre}</h3>} right={pr.url} />
            {pr.descripcion && <p className="cv-desc">{pr.descripcion}</p>}
          </div>
        ))}
      </CvSection>
    );
  }

  if (id === "educacion") {
    if (!cv.educacion.length) return null;
    return (
      <CvSection title={title}>
        {cv.educacion.map((ed) => (
          <div key={ed.id} className="cv-item">
            <Line left={<h3>{ed.institucion}</h3>} right={range(ed.fechaInicio, ed.fechaFin, false)} />
            {(ed.titulo || ed.campo) && (
              <p className="cv-muted">{[ed.titulo, ed.campo].filter(Boolean).join(", ")}</p>
            )}
            {ed.logros.filter(Boolean).length > 0 && (
              <ul>
                {ed.logros.filter(Boolean).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </CvSection>
    );
  }

  if (id === "certificados") {
    if (!cv.certificados.length) return null;
    return (
      <CvSection title={title}>
        {cv.certificados.map((c) => (
          <div key={c.id} className="cv-item">
            <Line left={<h3>{c.nombre}</h3>} right={c.fecha} />
            {(c.emisor || c.url) && <p className="cv-muted">{[c.emisor, c.url].filter(Boolean).join(" · ")}</p>}
          </div>
        ))}
      </CvSection>
    );
  }

  if (id === "idiomas") {
    if (!cv.idiomas.filter((i) => i.idioma).length) return null;
    return (
      <CvSection title={title}>
        <p className="cv-desc">
          {cv.idiomas
            .filter((i) => i.idioma)
            .map((i) => (i.nivel ? `${i.idioma}: ${i.nivel}` : i.idioma))
            .join("  ·  ")}
        </p>
      </CvSection>
    );
  }

  return null;
}

function CvSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cv-section">
      <div className="cv-section-head">
        <h2>{title}</h2>
        <div className="cv-rule" />
      </div>
      {children}
    </section>
  );
}
