import { useEffect, useState } from "react";
import { loadAnalysis } from "../lib/storage";

export default function HeaderNav() {
  const [path, setPath] = useState("/");
  const [hasAnalysis, setHasAnalysis] = useState(false);

  useEffect(() => {
    setPath(window.location.pathname);
    setHasAnalysis(!!loadAnalysis());
  }, []);

  const onHome = path === "/";
  const onAnalisis = path.startsWith("/analisis");
  const onEditor = path.startsWith("/editor");
  // En inicio: «Analizar CV». En /analisis o en el editor (si hay informe): «Análisis».
  // La pill navy es siempre la ruta actual (en el editor, Editor CV).
  const showAnalisisLink = onAnalisis || (onEditor && hasAnalysis);

  const pill = (active: boolean) =>
    `rounded-full px-3 py-1.5 ${active ? "bg-navy text-white" : "text-muted hover:text-ink"}`;

  return (
    <nav className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider">
      {showAnalisisLink ? (
        <a href="/analisis" className={pill(onAnalisis)}>
          Análisis
        </a>
      ) : (
        <a href="/" className={pill(onHome)}>
          Analizar CV
        </a>
      )}
      <a href="/editor" className={pill(onEditor)}>
        Editor CV
      </a>
    </nav>
  );
}
