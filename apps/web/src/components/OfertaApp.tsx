import { useRef, useState } from "react";
import { analyzeOffer, analyzeOfferFile } from "../lib/api";
import { saveOferta } from "../lib/storage";
import Spinner from "./Spinner";

export default function OfertaApp() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setError(null);
    setBusy(true);
    try {
      const result = file ? await analyzeOfferFile(file) : await analyzeOffer(texto, url);
      saveOferta(result);
      window.location.href = "/oferta/analisis";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo analizar la oferta.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-10">
      <header className="mb-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">Oferta</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">¿Vale la pena esta oferta?</h1>
        <p className="mt-3 text-sm text-muted">
          Pega el texto y te decimos lo que dice, lo que no dice y si merece tu tiempo.
        </p>
      </header>

      <section className="card p-5">
        <textarea
          className="field min-h-40"
          placeholder="Pega aquí el texto completo de la oferta o una URL (https://…)"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <input
          className="field mt-2"
          placeholder="URL (opcional). Si la página es solo JavaScript, pega el texto."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="button" className="mt-3 text-xs text-blue" onClick={() => inputRef.current?.click()}>
          {file ? file.name : "o subir PDF / DOCX"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
      </section>

      {error && <p className="mt-3 text-sm text-alta">{error}</p>}

      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy && <Spinner className="h-4 w-4" />}
        {busy ? "Analizando la oferta…" : "Analizar oferta"}
      </button>
    </div>
  );
}
