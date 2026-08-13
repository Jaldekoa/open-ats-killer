import { useEffect, useRef, useState } from "react";
import { analyzeFile, fetchHealth } from "../lib/api";
import { sampleAnalysis } from "../lib/sample";
import { saveAnalysis } from "../lib/storage";
import type { HealthResponse } from "../lib/types";

const ACCEPT = ".pdf,.docx,.txt,.md,.markdown";

export default function UploadZone() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() =>
        setHealth({
          ok: false,
          ollama: false,
          model: "qwen2.5:7b",
          ollama_url: "http://127.0.0.1:11434",
          detail: "No se pudo contactar con la API. Arranca el backend en el puerto 8000.",
        }),
      );
  }, []);

  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [busy]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const result = await analyzeFile(file);
      saveAnalysis(result);
      window.location.href = "/analisis";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo analizar el archivo.");
      setBusy(false);
    }
  }

  function openSample() {
    saveAnalysis(sampleAnalysis());
    window.location.href = "/analisis";
  }

  return (
    <div className="card p-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void handleFile(e.dataTransfer.files[0]);
        }}
        onClick={() => !busy && inputRef.current?.click()}
        className={`flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
          drag ? "border-blue bg-blue/5" : "border-line bg-page/60"
        } ${busy ? "pointer-events-none opacity-80" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        {busy ? (
          <>
            <p className="text-lg font-semibold">Analizando tu CV…</p>
            <p className="mt-2 text-sm text-muted">
              Extracción + nota con Ollama. Lleva {elapsed}s — en un 7B suele ser 15–60s.
            </p>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold">Arrastra tu CV aquí</p>
            <p className="mt-2 text-sm text-muted">o haz clic para seleccionar un archivo</p>
            <p className="mt-5 text-[11px] font-medium uppercase tracking-wider text-muted">
              PDF · DOCX · TXT · MD · máx. 5 MB
            </p>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={openSample}
          className="text-sm text-blue underline-offset-4 hover:underline"
        >
          Ver ejemplo de análisis →
        </button>
        <span className={`text-[11px] font-medium ${health?.ok ? "text-teal" : "text-alta"}`} title={health?.detail}>
          {health ? (health.ok ? `Ollama listo · ${health.model}` : "Ollama / API no listos") : "Comprobando Ollama…"}
        </span>
      </div>

      {health && !health.ok && (
        <p className="mt-3 rounded-lg bg-orange/10 px-3 py-2 text-sm text-ink">{health.detail}</p>
      )}
      {error && <p className="mt-3 rounded-lg bg-alta/10 px-3 py-2 text-sm text-ink">{error}</p>}
    </div>
  );
}
