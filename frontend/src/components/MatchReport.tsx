import { useEffect, useState } from "react";
import type { MatchResult } from "../lib/extraTypes";
import { scoreColorClass } from "../lib/scoreColor";
import { loadMatch } from "../lib/storage";
import ImprovementList from "./ImprovementList";
import ScoreRing from "./ScoreRing";

export default function MatchReport() {
  const [data, setData] = useState<MatchResult | null>(null);

  useEffect(() => {
    const stored = loadMatch();
    if (!stored) {
      window.location.href = "/match";
      return;
    }
    setData(stored);
  }, []);

  if (!data) return <div className="py-24 text-center text-sm text-muted">Cargando…</div>;

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <section className="card p-6 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Match CV · oferta</p>
        {data.oferta_titulo && <h1 className="mt-1 text-xl font-semibold">{data.oferta_titulo}</h1>}

        <div className="mt-6 flex flex-col gap-6 sm:flex-row">
          <ScoreRing value={data.overall} />
          <div>
            <p className={`text-sm font-semibold ${scoreColorClass(data.overall)}`}>{data.label}</p>
            <p className="mt-2 text-sm leading-relaxed">{data.summary}</p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal">Keywords que ya tienes</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.keywords_ok.map((s) => (
                <span key={s} className="pill">
                  {s}
                </span>
              ))}
              {data.keywords_ok.length === 0 && <span className="text-xs text-muted">Ninguna clara.</span>}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-alta">Keywords que faltan</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.keywords_faltan.map((s) => (
                <span key={s} className="rounded-full bg-alta/10 px-2 py-0.5 text-xs text-alta">
                  {s}
                </span>
              ))}
              {data.keywords_faltan.length === 0 && <span className="text-xs text-muted">Cubres lo esencial.</span>}
            </div>
          </div>
        </div>

        {data.fortalezas.length > 0 && (
          <ul className="mt-6 list-disc space-y-1 pl-5 text-sm">
            {data.fortalezas.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </section>

      <ImprovementList items={data.gaps} title="Huecos respecto a la oferta" />
      <ImprovementList items={data.cambios} title="Qué cambiar en el CV" />

      <p className="mt-8 text-center text-sm">
        <a href="/match" className="text-muted hover:text-ink">
          — Comparar otra oferta
        </a>
      </p>
    </main>
  );
}
