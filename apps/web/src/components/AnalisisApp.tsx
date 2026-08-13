import { useEffect, useState } from "react";
import { loadAnalysis } from "../lib/storage";
import { scoreColorClass } from "../lib/scoreColor";
import { flattenSkills, type AnalysisResult, type Severity } from "../lib/types";
import ScoreRing from "./ScoreRing";

const DOT: Record<Severity, string> = {
  alta: "bg-alta",
  media: "bg-media",
  baja: "bg-baja",
};

const LABEL: Record<Severity, string> = {
  alta: "ALTA",
  media: "MEDIA",
  baja: "BAJA",
};

export default function AnalisisApp() {
  const [data, setData] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    const stored = loadAnalysis();
    if (!stored) {
      window.location.href = "/";
      return;
    }
    setData(stored);
  }, []);

  if (!data) {
    return <div className="py-24 text-center text-sm text-muted">Cargando informe…</div>;
  }

  const name = (data.cv.personalInfo?.nombre || "").trim().split(/\s+/)[0] || "tú";
  const empty = !(data.cv.personalInfo?.nombre || "").trim() && data.cv.experiencia.length === 0;

  if (empty) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16 text-center">
        <h1 className="text-xl font-semibold">No se pudo leer el CV</h1>
        <p className="mt-3 text-sm text-muted">
          El modelo no extrajo datos. Comprueba que el PDF tenga texto seleccionable (no sea un escaneo) y vuelve a
          intentarlo.
        </p>
        <a href="/" className="mt-6 inline-block rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white">
          Analizar otro CV
        </a>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <section className="card p-6 sm:p-8">
        <div className="mb-4 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
          <span>Compatibilidad ATS</span>
          <a href="/editor" className="rounded-full bg-navy px-3 py-1.5 text-white">
            Ir al editor
          </a>
        </div>

        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <ScoreRing value={data.score.overall} />
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-semibold ${scoreColorClass(data.score.overall)}`}>
              {data.score.label || "Mejorable"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {fixGreeting(data.score.summary, name, data.score.overall)}
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 divide-x divide-line border-t border-line pt-5 text-center">
          <Stat value={String(data.stats.words)} label="palabras" />
          <Stat value={data.stats.pages > 1 ? `~${data.stats.pages}` : String(data.stats.pages)} label="páginas" />
          <Stat
            value={`${data.stats.keyword_density}%`}
            label="densidad keywords"
            warn={data.stats.keyword_density < 8}
          />
        </div>

        {(() => {
          const skills = [...new Set([...flattenSkills(data.cv), ...(data.skills_detected || [])])];
          return skills.length > 0 ? (
          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Skills detectadas</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <span key={s} className="pill">
                  {s}
                </span>
              ))}
            </div>
          </div>
          ) : null;
        })()}

        <div className="mt-5 grid grid-cols-2 gap-2 text-[11px] text-muted sm:grid-cols-4">
          <MiniBar label="Keywords" n={data.score.keywords} />
          <MiniBar label="Formato" n={data.score.format} />
          <MiniBar label="Experiencia" n={data.score.experience} />
          <MiniBar label="Stack" n={data.score.stack} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Mejoras recomendadas</h2>
        <p className="mt-1 text-sm text-muted">
          Cada punto es independiente. Al editar el CV pueden aparecer puntos nuevos. La puntuación puede subir o bajar.
        </p>
        <ul className="mt-5 space-y-3">
          {data.improvements.map((item, i) => (
            <li key={i} className="card p-5">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span className={`h-2 w-2 rounded-full ${DOT[item.severity]}`} />
                <span className={`text-[10px] font-bold tracking-wider ${item.severity === "alta" ? "text-alta" : item.severity === "media" ? "text-media" : "text-baja"}`}>
                  {LABEL[item.severity]}
                </span>
                <span>{item.title}</span>
              </p>
              {item.items.length > 0 && (
                <ul className="mt-3 space-y-1.5 pl-4 text-sm text-muted">
                  {item.items.map((line, j) => (
                    <li key={j} className="flex gap-2">
                      <span className="text-line">›</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl bg-navy p-5 text-white sm:flex sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">¿Empezamos a mejorar tu CV?</p>
          <p className="mt-1 text-sm text-white/70">Abre el editor: izquierda los campos, derecha la vista previa ATS.</p>
        </div>
        <a
          href="/editor"
          className="mt-4 inline-flex rounded-full bg-white px-4 py-2 text-sm font-semibold text-navy sm:mt-0"
        >
          Abrir editor
        </a>
      </section>

      <p className="mt-8 text-center text-sm">
        <a href="/" className="text-muted hover:text-ink">
          — Analizar otro CV
        </a>
      </p>
    </main>
  );
}

function fixGreeting(summary: string, name: string, overall: number): string {
  const fallback = `Hola ${name}, tu CV alcanza un ${overall} sobre 100 en compatibilidad ATS.`;
  if (!summary.trim()) return fallback;
  return summary.replace(/^Hola\s+[^\s,]+/u, `Hola ${name}`);
}

function Stat({ value, label, warn }: { value: string; label: string; warn?: boolean }) {
  return (
    <div>
      <p className={`text-xl font-semibold ${warn ? "text-alta" : "text-ink"}`}>{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}

function MiniBar({ label, n }: { label: string; n: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between">
        <span>{label}</span>
        <span>{n}</span>
      </div>
      <div className="h-1 rounded-full bg-line">
        <div className="h-full rounded-full bg-navy" style={{ width: `${n}%` }} />
      </div>
    </div>
  );
}
