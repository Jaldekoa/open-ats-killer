import { type ReactNode } from "react";
import {
  emptyCertification,
  emptyEducation,
  emptyExperience,
  emptyLanguage,
  emptyProject,
  isSectionVisible,
  type CVData,
  type SkillGroups,
} from "../lib/types";
import SectionOrder from "./SectionOrder";

const SKILL_META: { key: keyof SkillGroups; label: string }[] = [
  { key: "languages", label: "Languages" },
  { key: "frameworks", label: "Frameworks" },
  { key: "databases", label: "Databases" },
  { key: "tools", label: "Technologies / Tools" },
  { key: "practices", label: "Practices" },
];

export default function FieldPanel({
  cv,
  onChange,
  foto,
  onFoto,
}: {
  cv: CVData;
  onChange: (cv: CVData) => void;
  foto: string;
  onFoto: (dataUrl: string) => void;
}) {
  const p = cv.personalInfo;

  return (
    <div className="space-y-4 pb-10">
      <Card title="Información personal">
        <Field
          label="Nombre completo"
          value={p.nombre}
          onChange={(v) => onChange({ ...cv, personalInfo: { ...p, nombre: v } })}
        />
        <Field
          label="Título profesional"
          value={p.cargo}
          onChange={(v) => onChange({ ...cv, personalInfo: { ...p, cargo: v } })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Email"
            value={p.email}
            onChange={(v) => onChange({ ...cv, personalInfo: { ...p, email: v } })}
          />
          <Field
            label="Teléfono"
            value={p.telefono}
            onChange={(v) => onChange({ ...cv, personalInfo: { ...p, telefono: v } })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="LinkedIn"
            value={p.linkedin}
            onChange={(v) => onChange({ ...cv, personalInfo: { ...p, linkedin: v } })}
          />
          <Field
            label="Ubicación"
            value={p.ubicacion}
            onChange={(v) => onChange({ ...cv, personalInfo: { ...p, ubicacion: v } })}
          />
        </div>
        <Field
          label="Web / Portfolio"
          value={p.website}
          onChange={(v) => onChange({ ...cv, personalInfo: { ...p, website: v } })}
        />
        <div>
          <span className="lbl">Foto de perfil</span>
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line text-center text-xs text-muted">
            {foto ? (
              <img src={foto} alt="" className="h-20 w-20 rounded-full object-cover" />
            ) : (
              <span>PNG o JPG · máx. 2 MB · circular, se verá en el PDF</span>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file || file.size > 2 * 1024 * 1024) return;
                const reader = new FileReader();
                reader.onload = () => onFoto(String(reader.result || ""));
                reader.readAsDataURL(file);
              }}
            />
          </label>
          {foto && (
            <button type="button" className="mt-1 text-xs text-muted" onClick={() => onFoto("")}>
              Quitar foto
            </button>
          )}
        </div>
      </Card>

      <SectionOrder cv={cv} onChange={onChange} />

      <Card title="Habilidades" hidden={!isSectionVisible(cv, "habilidades")}>
        {SKILL_META.map((g) => (
          <TagGroup
            key={g.key}
            label={g.label}
            tags={cv.habilidades[g.key]}
            onChange={(tags) => onChange({ ...cv, habilidades: { ...cv.habilidades, [g.key]: tags } })}
          />
        ))}
      </Card>

      <Card title="Extracto" hidden={!isSectionVisible(cv, "resumen")}>
        <Field
          label="Resumen profesional (opcional)"
          multiline
          value={cv.resumen}
          onChange={(v) => onChange({ ...cv, resumen: v })}
        />
      </Card>

      <Card
        title="Experiencia"
        hidden={!isSectionVisible(cv, "experiencia")}
        action={
          <button type="button" className="text-xs font-medium text-blue" onClick={() => onChange({ ...cv, experiencia: [...cv.experiencia, emptyExperience()] })}>
            Añadir experiencia
          </button>
        }
      >
        {cv.experiencia.map((job, i) => (
          <div key={job.id} className="space-y-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-muted">Posición {i + 1}</p>
              <button
                type="button"
                className="text-xs text-muted hover:text-alta"
                onClick={() => onChange({ ...cv, experiencia: cv.experiencia.filter((x) => x.id !== job.id) })}
              >
                Eliminar
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Empresa" value={job.empresa} onChange={(v) => patchExp(cv, onChange, job.id, { empresa: v })} />
              <Field label="Cargo" value={job.cargo} onChange={(v) => patchExp(cv, onChange, job.id, { cargo: v })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Fecha inicio" value={job.fechaInicio} onChange={(v) => patchExp(cv, onChange, job.id, { fechaInicio: v })} />
              <Field label="Fecha fin" value={job.actual ? "" : job.fechaFin} onChange={(v) => patchExp(cv, onChange, job.id, { fechaFin: v })} />
            </div>
            <Field label="Ubicación" value={job.ubicacion} onChange={(v) => patchExp(cv, onChange, job.id, { ubicacion: v })} />
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={job.actual}
                onChange={(e) => patchExp(cv, onChange, job.id, { actual: e.target.checked, fechaFin: e.target.checked ? "" : job.fechaFin })}
              />
              Trabajo actual
            </label>
            <div>
              <span className="lbl">Logros y responsabilidades</span>
              <div className="space-y-2">
                {job.bullets.map((b, bi) => (
                  <div key={bi} className="flex gap-2">
                    <span className="pt-2 text-muted">•</span>
                    <textarea
                      rows={2}
                      className="field"
                      value={b}
                      onChange={(e) => {
                        const bullets = job.bullets.map((x, j) => (j === bi ? e.target.value : x));
                        patchExp(cv, onChange, job.id, { bullets });
                      }}
                    />
                    <button
                      type="button"
                      className="text-xs text-muted"
                      onClick={() =>
                        patchExp(cv, onChange, job.id, { bullets: job.bullets.filter((_, j) => j !== bi) })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="mt-2 text-xs font-medium text-blue"
                onClick={() => patchExp(cv, onChange, job.id, { bullets: [...job.bullets, ""] })}
              >
                + Añadir punto
              </button>
            </div>
          </div>
        ))}
      </Card>

      <Card
        title="Proyectos"
        hidden={!isSectionVisible(cv, "proyectos")}
        action={
          <button type="button" className="text-xs font-medium text-blue" onClick={() => onChange({ ...cv, proyectos: [...cv.proyectos, emptyProject()] })}>
            Añadir proyecto
          </button>
        }
      >
        {cv.proyectos.map((pr, i) => (
          <div key={pr.id} className="space-y-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
            <div className="flex justify-between text-xs font-semibold text-muted">
              <span>Proyecto {i + 1}</span>
              <button type="button" className="font-normal hover:text-alta" onClick={() => onChange({ ...cv, proyectos: cv.proyectos.filter((x) => x.id !== pr.id) })}>
                Eliminar
              </button>
            </div>
            <Field
              label="Nombre del proyecto"
              value={pr.nombre}
              onChange={(v) =>
                onChange({ ...cv, proyectos: cv.proyectos.map((x) => (x.id === pr.id ? { ...x, nombre: v } : x)) })
              }
            />
            <Field
              label="Descripción"
              multiline
              value={pr.descripcion}
              onChange={(v) =>
                onChange({ ...cv, proyectos: cv.proyectos.map((x) => (x.id === pr.id ? { ...x, descripcion: v } : x)) })
              }
            />
            <Field
              label="URL / GitHub"
              value={pr.url}
              onChange={(v) =>
                onChange({ ...cv, proyectos: cv.proyectos.map((x) => (x.id === pr.id ? { ...x, url: v } : x)) })
              }
            />
          </div>
        ))}
      </Card>

      <Card
        title="Educación"
        hidden={!isSectionVisible(cv, "educacion")}
        action={
          <button type="button" className="text-xs font-medium text-blue" onClick={() => onChange({ ...cv, educacion: [...cv.educacion, emptyEducation()] })}>
            Añadir educación
          </button>
        }
      >
        {cv.educacion.map((ed, i) => (
          <div key={ed.id} className="space-y-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
            <div className="flex justify-between text-xs font-semibold text-muted">
              <span>Formación {i + 1}</span>
              <button type="button" className="font-normal hover:text-alta" onClick={() => onChange({ ...cv, educacion: cv.educacion.filter((x) => x.id !== ed.id) })}>
                Eliminar
              </button>
            </div>
            <Field
              label="Institución"
              value={ed.institucion}
              onChange={(v) =>
                onChange({ ...cv, educacion: cv.educacion.map((x) => (x.id === ed.id ? { ...x, institucion: v } : x)) })
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Título"
                value={ed.titulo}
                onChange={(v) =>
                  onChange({ ...cv, educacion: cv.educacion.map((x) => (x.id === ed.id ? { ...x, titulo: v } : x)) })
                }
              />
              <Field
                label="Campo de estudio"
                value={ed.campo}
                onChange={(v) =>
                  onChange({ ...cv, educacion: cv.educacion.map((x) => (x.id === ed.id ? { ...x, campo: v } : x)) })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Fecha inicio"
                value={ed.fechaInicio}
                onChange={(v) =>
                  onChange({ ...cv, educacion: cv.educacion.map((x) => (x.id === ed.id ? { ...x, fechaInicio: v } : x)) })
                }
              />
              <Field
                label="Fecha fin"
                value={ed.fechaFin}
                onChange={(v) =>
                  onChange({ ...cv, educacion: cv.educacion.map((x) => (x.id === ed.id ? { ...x, fechaFin: v } : x)) })
                }
              />
            </div>
            <Field
              label="Logros destacados (opcional)"
              multiline
              value={ed.logros.join("\n")}
              onChange={(v) =>
                onChange({
                  ...cv,
                  educacion: cv.educacion.map((x) => (x.id === ed.id ? { ...x, logros: v.split("\n") } : x)),
                })
              }
            />
          </div>
        ))}
      </Card>

      <Card
        title="Certificados"
        hidden={!isSectionVisible(cv, "certificados")}
        action={
          <button
            type="button"
            className="text-xs font-medium text-blue"
            onClick={() => onChange({ ...cv, certificados: [...(cv.certificados || []), emptyCertification()] })}
          >
            Añadir certificado
          </button>
        }
      >
        {(cv.certificados || []).map((c, i) => (
          <div key={c.id} className="space-y-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
            <div className="flex justify-between text-xs font-semibold text-muted">
              <span>Certificado {i + 1}</span>
              <button
                type="button"
                className="font-normal hover:text-alta"
                onClick={() => onChange({ ...cv, certificados: cv.certificados.filter((x) => x.id !== c.id) })}
              >
                Eliminar
              </button>
            </div>
            <Field
              label="Nombre"
              value={c.nombre}
              onChange={(v) =>
                onChange({
                  ...cv,
                  certificados: cv.certificados.map((x) => (x.id === c.id ? { ...x, nombre: v } : x)),
                })
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Emisor"
                value={c.emisor}
                onChange={(v) =>
                  onChange({
                    ...cv,
                    certificados: cv.certificados.map((x) => (x.id === c.id ? { ...x, emisor: v } : x)),
                  })
                }
              />
              <Field
                label="Fecha"
                value={c.fecha}
                onChange={(v) =>
                  onChange({
                    ...cv,
                    certificados: cv.certificados.map((x) => (x.id === c.id ? { ...x, fecha: v } : x)),
                  })
                }
              />
            </div>
            <Field
              label="URL (opcional)"
              value={c.url}
              onChange={(v) =>
                onChange({
                  ...cv,
                  certificados: cv.certificados.map((x) => (x.id === c.id ? { ...x, url: v } : x)),
                })
              }
            />
          </div>
        ))}
      </Card>

      <Card
        title="Idiomas"
        hidden={!isSectionVisible(cv, "idiomas")}
        action={
          <button type="button" className="text-xs font-medium text-blue" onClick={() => onChange({ ...cv, idiomas: [...cv.idiomas, emptyLanguage()] })}>
            Añadir idioma
          </button>
        }
      >
        {cv.idiomas.map((lang) => (
          <div key={lang.id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <Field
              label="Idioma"
              value={lang.idioma}
              onChange={(v) =>
                onChange({ ...cv, idiomas: cv.idiomas.map((x) => (x.id === lang.id ? { ...x, idioma: v } : x)) })
              }
            />
            <Field
              label="Nivel"
              value={lang.nivel}
              onChange={(v) =>
                onChange({ ...cv, idiomas: cv.idiomas.map((x) => (x.id === lang.id ? { ...x, nivel: v } : x)) })
              }
            />
            <button
              type="button"
              className="mb-1 text-xs text-muted hover:text-alta"
              onClick={() => onChange({ ...cv, idiomas: cv.idiomas.filter((x) => x.id !== lang.id) })}
            >
              Quitar
            </button>
          </div>
        ))}
      </Card>
    </div>
  );
}

function patchExp(cv: CVData, onChange: (cv: CVData) => void, id: string, patch: Partial<CVData["experiencia"][number]>) {
  onChange({ ...cv, experiencia: cv.experiencia.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
}

function Card({
  title,
  action,
  children,
  hidden,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  hidden?: boolean;
}) {
  return (
    <section className={`card p-5 ${hidden ? "opacity-60" : ""}`}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
          {title}
          {hidden && <span className="ml-2 font-medium normal-case tracking-normal">· oculta en el PDF</span>}
        </h2>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="lbl">{label}</span>
      {multiline ? (
        <textarea rows={3} className="field" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="field" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function TagGroup({ label, tags, onChange }: { label: string; tags: string[]; onChange: (tags: string[]) => void }) {
  return (
    <div>
      <span className="lbl">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((t) => (
          <span key={t} className="pill">
            {t}
            <button type="button" className="text-muted" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Quitar ${t}`}>
              ×
            </button>
          </span>
        ))}
        <input
          className="min-w-28 flex-1 border-0 bg-transparent px-1 py-1 text-sm outline-none"
          placeholder="Añadir"
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const v = e.currentTarget.value.trim();
            if (!v || tags.includes(v)) return;
            onChange([...tags, v]);
            e.currentTarget.value = "";
          }}
        />
      </div>
    </div>
  );
}
