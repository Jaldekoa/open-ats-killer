import { SECTION_LABELS } from "../lib/sections";
import { normalizeLayout, type CVData, type SectionId } from "../lib/types";

export default function SectionOrder({ cv, onChange }: { cv: CVData; onChange: (cv: CVData) => void }) {
  const layout = normalizeLayout(cv.layout);

  function move(index: number, dir: -1 | 1) {
    const next = index + dir;
    if (next < 0 || next >= layout.order.length) return;
    const order = [...layout.order];
    [order[index], order[next]] = [order[next], order[index]];
    onChange({ ...cv, layout: { ...layout, order } });
  }

  function toggle(id: SectionId) {
    const hidden = layout.hidden.includes(id)
      ? layout.hidden.filter((x) => x !== id)
      : [...layout.hidden, id];
    onChange({ ...cv, layout: { ...layout, hidden } });
  }

  return (
    <section className="card p-5">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Orden y visibilidad</h2>
      <p className="mt-1 mb-3 text-xs text-muted">
        Sube o baja cada bloque. Desactívalo para que no salga en la vista previa ni en el PDF.
      </p>
      <ul className="space-y-1.5">
        {layout.order.map((id, i) => {
          const on = !layout.hidden.includes(id);
          return (
            <li key={id} className="flex items-center gap-2 rounded-lg border border-line bg-page/50 px-2 py-1.5">
              <div className="flex flex-col">
                <button
                  type="button"
                  aria-label="Subir"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="px-1 text-[10px] leading-none text-muted disabled:opacity-30"
                >
                  ▲
                </button>
                <button
                  type="button"
                  aria-label="Bajar"
                  disabled={i === layout.order.length - 1}
                  onClick={() => move(i, 1)}
                  className="px-1 text-[10px] leading-none text-muted disabled:opacity-30"
                >
                  ▼
                </button>
              </div>
              <span className={`flex-1 text-sm ${on ? "text-ink" : "text-muted line-through"}`}>
                {SECTION_LABELS.es[id]}
              </span>
              <button
                type="button"
                onClick={() => toggle(id)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  on ? "bg-teal/10 text-teal" : "bg-line text-muted"
                }`}
              >
                {on ? "Visible" : "Oculta"}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
