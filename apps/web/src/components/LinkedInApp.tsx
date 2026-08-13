import { useRef, useState } from "react";
import { analyzeLinkedIn, fetchHealth } from "../lib/api";
import { saveLinkedIn } from "../lib/storage";
import Spinner from "./Spinner";

export default function LinkedInApp() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  async function run(f: File | null) {
    if (!f) {
      setError("Sube el PDF de tu perfil de LinkedIn.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await fetchHealth();
      const result = await analyzeLinkedIn(f);
      saveLinkedIn(result);
      window.location.href = "/linkedin/analisis";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo analizar el perfil.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-10">
      <header className="mb-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">LinkedIn</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Optimiza tu perfil de LinkedIn</h1>
        <p className="mt-3 text-sm text-muted">
          Descarga el PDF de tu perfil y descubre cómo mejorar titular, extracto y visibilidad ante recruiters.
        </p>
      </header>

      <section className="card mb-4 p-5 text-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Cómo descargar el PDF</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-ink">
          <li>
            Abre tu perfil y pulsa <strong>Más</strong> (junto a Conectar o Seguir).
          </li>
          <li>
            Elige <strong>Guardar en PDF</strong> (Save to PDF).
          </li>
          <li>Sube ese archivo aquí.</li>
        </ol>
        <p className="mt-4 text-xs text-muted">
          Analizamos titular, About, experiencia, educación, habilidades y certificaciones. El PDF de LinkedIn no
          incluye recomendaciones ni el recuento de validaciones.
        </p>
      </section>

      <div
        className="card flex min-h-36 cursor-pointer flex-col items-center justify-center border border-dashed border-line p-6 text-center"
        onClick={() => !busy && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        {busy ? (
          <>
            <Spinner className="h-8 w-8 text-navy" />
            <p className="mt-3 text-sm font-semibold">Analizando el perfil…</p>
          </>
        ) : (
          <>
            <p className="font-semibold">{file ? file.name : "Sube el PDF de tu perfil de LinkedIn"}</p>
            <p className="mt-1 text-xs text-muted">Haz clic o elige un archivo</p>
          </>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-alta">{error}</p>}

      <button
        type="button"
        disabled={busy}
        onClick={() => void run(file)}
        className="mt-4 w-full rounded-xl bg-navy py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        Analizar perfil de LinkedIn
      </button>
    </div>
  );
}
