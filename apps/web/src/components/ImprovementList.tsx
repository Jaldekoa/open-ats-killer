import type { Improvement, Severity } from "../lib/types";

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

export default function ImprovementList({
  items,
  title = "Mejoras recomendadas",
}: {
  items: Improvement[];
  title?: string;
}) {
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="mt-5 space-y-3">
        {items.map((item, i) => (
          <li key={i} className="card p-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className={`h-2 w-2 rounded-full ${DOT[item.severity]}`} />
              <span
                className={`text-[10px] font-bold tracking-wider ${
                  item.severity === "alta" ? "text-alta" : item.severity === "media" ? "text-media" : "text-baja"
                }`}
              >
                {LABEL[item.severity]}
              </span>
              <span>{item.title}</span>
            </p>
            {item.items.length > 0 && (
              <ul className="mt-3 space-y-1.5 pl-4 text-sm text-muted">
                {item.items.map((line, j) => (
                  <li key={j} className="flex gap-2">
                    <span>›</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
