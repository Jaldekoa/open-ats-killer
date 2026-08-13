import { useEffect, useState } from "react";
import type { OfferResult } from "../lib/extraTypes";
import { scoreColorClass } from "../lib/scoreColor";
import { loadOferta } from "../lib/storage";
import ScoreRing from "./ScoreRing";

export default function OfertaReport() {
  const [data, setData] = useState<OfferResult | null>(null);

  useEffect(() => {
    const stored = loadOferta();
    if (!stored) {
      window.location.href = "/oferta";
      return;
    }
    setData(stored);
  }, []);

  if (!data) return <div className="py-24 text-center text-sm text-muted">Cargando…</div>;

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <section className="card p-6 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Análisis de oferta</p>
        <h1 className="mt-1 text-xl font-semibold">
          {data.titulo || "Oferta"}
          {data.empresa ? ` · ${data.empresa}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {data.salario} · {data.modalidad}
        </p>

        <div className="mt-6 flex flex-col gap-6 sm:flex-row">
          <ScoreRing value={data.worth_score} />
          <div>
            <p className={`text-sm font-semibold ${scoreColorClass(data.worth_score)}`}>{data.worth_label}</p>
            <p className="mt-2 text-sm leading-relaxed">{data.summary}</p>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-sm font-semibold text-teal">Lo que sí dice</h2>
          <ul className="mt-3 list-disc space-y-1 pl-4 text-sm">
            {data.dice.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="text-sm font-semibold text-alta">Lo que no dice</h2>
          <ul className="mt-3 list-disc space-y-1 pl-4 text-sm">
            {data.no_dice.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-flag-green/30 bg-flag-green/5 p-5">
          <h2 className="text-sm font-semibold text-flag-green">Green flags</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm font-medium text-flag-green">
            {data.green_flags.map((x) => (
              <li key={x}>{x}</li>
            ))}
            {data.green_flags.length === 0 && (
              <li className="list-none font-normal text-muted">Ninguna con evidencia en el anuncio.</li>
            )}
          </ul>
        </section>
        <section className="rounded-2xl border border-flag-red/30 bg-flag-red/5 p-5">
          <h2 className="text-sm font-semibold text-flag-red">Red flags</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm font-medium text-flag-red">
            {data.red_flags.map((x) => (
              <li key={x}>{x}</li>
            ))}
            {data.red_flags.length === 0 && (
              <li className="list-none font-normal text-muted">Ninguna con evidencia en el anuncio.</li>
            )}
          </ul>
        </section>
      </div>

      {data.preguntas.length > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="text-sm font-semibold">Pregunta en la primera llamada</h2>
          <ul className="mt-3 list-disc space-y-1 pl-4 text-sm">
            {data.preguntas.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-center text-sm">
        <a href="/oferta" className="text-muted hover:text-ink">
          — Analizar otra oferta
        </a>
      </p>
    </main>
  );
}
