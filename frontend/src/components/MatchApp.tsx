import { useEffect, useRef, useState } from "react";
import { matchCV, matchCVForm } from "../lib/api";
import { loadDraft, saveMatch } from "../lib/storage";
import type { CVData } from "../lib/types";
import Spinner from "./Spinner";

export default function MatchApp() {
  const cvInput = useRef<HTMLInputElement>(null);
  const offerInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<CVData | null>(null);
  const [useDraft, setUseDraft] = useState(true);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [offerFile, setOfferFile] = useState<File | null>(null);
  const [oferta, setOferta] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cv = loadDraft();
    setDraft(cv);
    setUseDraft(!!cv);
  }, []);

  async function run() {
    setError(null);
    setBusy(true);
    try {
      let result;
      if (useDraft && draft && !offerFile && !url.trim()) {
        result = await matchCV(draft, oferta);
      } else {
        const fd = new FormData();
        if (useDraft && draft) fd.append("cv_json", JSON.stringify(draft));
        else if (cvFile) fd.append("cv_file", cvFile);
        else throw new Error("Sube un CV o usa el del editor.");
        fd.append("oferta", oferta);
        fd.append("oferta_url", url);
        if (offerFile) fd.append("oferta_file", offerFile);
        result = await matchCVForm(fd);
      }
      saveMatch(result);
      window.location.href = "/match/analisis";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo calcular el match.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-10">
      <header className="mb-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">CV vs oferta</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">¿Tu CV encaja con esta oferta?</h1>
        <p className="mt-3 text-sm text-muted">
          Compara tu CV con una oferta concreta: keywords que faltan, qué cambiar y cómo subir el match.
        </p>
      </header>

      <section className="card mb-4 p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Tu CV</p>
        {draft && (
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={useDraft} onChange={(e) => setUseDraft(e.target.checked)} />
            Usar el CV del editor ({draft.personalInfo.nombre || "sin nombre"})
          </label>
        )}
        {(!draft || !useDraft) && (
          <button
            type="button"
            className="mt-3 w-full rounded-xl border border-dashed border-line py-6 text-sm"
            onClick={() => cvInput.current?.click()}
          >
            {cvFile ? cvFile.name : "Sube tu CV PDF o DOCX"}
          </button>
        )}
        <input
          ref={cvInput}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => setCvFile(e.target.files?.[0] || null)}
        />
      </section>

      <section className="card mb-4 p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Oferta de trabajo</p>
        <textarea
          className="field mt-3 min-h-32"
          placeholder="Pega el texto de la oferta o una URL (https://…)"
          value={oferta}
          onChange={(e) => setOferta(e.target.value)}
        />
        <input
          className="field mt-2"
          placeholder="URL de la oferta (opcional)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="button" className="mt-3 text-xs text-blue" onClick={() => offerInput.current?.click()}>
          {offerFile ? offerFile.name : "o subir PDF / DOCX de la oferta"}
        </button>
        <input
          ref={offerInput}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => setOfferFile(e.target.files?.[0] || null)}
        />
      </section>

      {error && <p className="mb-3 text-sm text-alta">{error}</p>}

      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy && <Spinner className="h-4 w-4" />}
        {busy ? "Comparando…" : "Comprobar match"}
      </button>
    </div>
  );
}
