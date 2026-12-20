interface Props {
  currentPath: string;
  variant?: "bar" | "menu";
}

export default function HeaderNav({ currentPath, variant = "bar" }: Props) {
  const p = currentPath;
  const onCvAnalisis = p.startsWith("/analisis");
  const onEditor = p.startsWith("/editor");
  const onLinkedin = p.startsWith("/linkedin");
  const onMatch = p.startsWith("/match");
  const onOferta = p.startsWith("/oferta");
  const onHome = p === "/";

  const links = [
    onCvAnalisis || onEditor
      ? { href: "/analisis", label: "Análisis", active: onCvAnalisis }
      : { href: "/", label: "Analizar CV", active: onHome },
    { href: "/editor", label: "Editor", active: onEditor },
    { href: "/linkedin", label: "LinkedIn", active: onLinkedin },
    { href: "/match", label: "CV vs oferta", active: onMatch },
    { href: "/oferta", label: "Analizar oferta", active: onOferta },
  ];

  if (variant === "menu") {
    return (
      <nav className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider" aria-label="Principal">
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            aria-current={l.active ? "page" : undefined}
            className={`rounded-xl px-4 py-3 ${l.active ? "bg-navy text-white" : "text-muted hover:bg-page hover:text-ink"}`}
          >
            {l.label}
          </a>
        ))}
      </nav>
    );
  }

  return (
    <nav className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider" aria-label="Principal">
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          aria-current={l.active ? "page" : undefined}
          className={`whitespace-nowrap rounded-full px-2.5 py-1.5 ${l.active ? "bg-navy text-white" : "text-muted hover:text-ink"}`}
        >
          {l.label}
        </a>
      ))}
    </nav>
  );
}
