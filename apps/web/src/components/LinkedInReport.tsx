import { useEffect, useState } from "react";
import { loadLinkedIn } from "../lib/storage";
import { scoreColorClass } from "../lib/scoreColor";
import type { LinkedInResult } from "../lib/extraTypes";
import ImprovementList from "./ImprovementList";
import ScoreRing from "./ScoreRing";

export default function LinkedInReport() {
  const [data, setData] = useState<LinkedInResult | null>(null);

  useEffect(() => {
    const stored = loadLinkedIn();
    if (!stored) {
      window.location.href = "/linkedin";
      return;
    }
    setData(stored);
  }, []);

  if (!data) return <div className="py-24 text-center text-sm text-muted">Cargando…</div>;

  const bars = [
    ["Titular", data.score.headline],
    ["About", data.score.about],
    ["Experiencia", data.score.experience],
    ["Skills", data.score.skills],
    ["Visibilidad", data.score.visibility],
  ] as const;

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <section className="card p-6 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Perfil de LinkedIn</p>
        <h1 className="mt-1 text-xl font-semibold">{data.nombre || "Tu perfil"}</h1>
        {data.headline && <p className="mt-1 text-sm text-muted">{data.headline}</p>}

        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
          <ScoreRing value={data.score.overall} />
          <div>
            <p className={`text-sm font-semibold ${scoreColorClass(data.score.overall)}`}>{data.score.label}</p>
            <p className="mt-2 text-sm leading-relaxed">{data.score.summary}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 text-[11px] text-muted sm:grid-cols-5">
          {bars.map(([label, n]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between">
                <span>{label}</span>
                <span>{n}</span>
              </div>
              <div className="h-1 rounded-full bg-line">
                <div className="h-full rounded-full bg-navy" style={{ width: `${n}%` }} />
              </div>
            </div>
          ))}
        </div>

        {data.skills_detected.length > 0 && (
          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Skills detectadas</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.skills_detected.map((s) => (
                <span key={s} className="pill">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {data.pdf_no_incluye.length > 0 && (
          <p className="mt-4 text-xs text-muted">El PDF no incluye: {data.pdf_no_incluye.join(" · ")}.</p>
        )}
      </section>

      <ImprovementList items={data.improvements} />

      <p className="mt-8 text-center text-sm">
        <a href="/linkedin" className="text-muted hover:text-ink">
          — Analizar otro perfil
        </a>
      </p>
    </main>
  );
}
