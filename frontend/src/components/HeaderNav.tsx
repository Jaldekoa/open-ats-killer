interface Props {
  currentPath: string;
}

export default function HeaderNav({ currentPath }: Props) {
  const p = currentPath;
  const onCvAnalisis = p.startsWith("/analisis");
  const onEditor = p.startsWith("/editor");
  const onLinkedin = p.startsWith("/linkedin");
  const onMatch = p.startsWith("/match");
  const onOferta = p.startsWith("/oferta");
  const onHome = p === "/";

  const pill = (active: boolean) =>
    `whitespace-nowrap rounded-full px-2.5 py-1.5 ${active ? "bg-navy text-white" : "text-muted hover:text-ink"}`;

  return (
    <nav className="flex max-w-[46rem] flex-wrap items-center justify-center gap-0.5 text-[10px] font-semibold uppercase tracking-wider sm:gap-1 sm:text-xs">
      {onCvAnalisis || onEditor ? (
        <a href="/analisis" className={pill(onCvAnalisis)}>
          Análisis
        </a>
      ) : (
        <a href="/" className={pill(onHome)}>
          Analizar CV
        </a>
      )}
      <a href="/editor" className={pill(onEditor)}>
        Editor
      </a>
      <a href="/linkedin" className={pill(onLinkedin)}>
        LinkedIn
      </a>
      <a href="/match" className={pill(onMatch)}>
        CV vs oferta
      </a>
      <a href="/oferta" className={pill(onOferta)}>
        Analizar oferta
      </a>
    </nav>
  );
}
