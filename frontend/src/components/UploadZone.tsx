import { useEffect, useRef, useState } from "react";
import { analyzeFile, fetchHealth } from "../lib/api";
import { sampleAnalysis } from "../lib/sample";
import { findInstalledModel, loadOllamaModel, saveAnalysis, saveOllamaModel } from "../lib/storage";
import type { HealthResponse } from "../lib/types";
import Spinner from "./Spinner";

const ACCEPT = ".pdf,.docx,.doc,.txt,.md,.markdown,application/pdf,text/plain,text/markdown";

const OK_EXT = [".pdf", ".docx", ".txt", ".md", ".markdown"];
const OK_MIME = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
];

function filesFromDataTransfer(dt: DataTransfer): File[] {
  const out: File[] = [];
  if (dt.files && dt.files.length) {
    out.push(...Array.from(dt.files));
  }
  if (dt.items) {
    for (const item of Array.from(dt.items)) {
      if (item.kind !== "file") continue;
      const file = item.getAsFile();
      if (file && !out.some((f) => f.name === file.name && f.size === file.size)) {
        out.push(file);
      }
    }
  }
  return out.filter((f) => f.size > 0 && f.name !== ".");
}

function isSupported(file: File): { ok: boolean; reason?: string } {
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".doc") && !name.endsWith(".docx")) {
    return { ok: false, reason: "El .doc antiguo no está soportado. Guárdalo como .docx o PDF." };
  }
  if (OK_EXT.some((ext) => name.endsWith(ext))) return { ok: true };
  if (OK_MIME.includes(file.type)) return { ok: true };
  if (!name && !file.type) {
    return { ok: false, reason: "No pude leer el archivo. Prueba a hacer clic y seleccionarlo." };
  }
  return { ok: false, reason: "Formato no soportado. Usa PDF, DOCX, TXT o Markdown." };
}

export default function UploadZone() {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [selectedModel, setSelectedModel] = useState("");

  useEffect(() => {
    fetchHealth()
      .then((data) => {
        const models = data.models ?? [];
        const stored = findInstalledModel(loadOllamaModel(), models);
        const fromEnv = findInstalledModel(data.default_model || data.model, models);
        if (stored) {
          saveOllamaModel(stored);
          setSelectedModel(stored);
        } else if (fromEnv) {
          saveOllamaModel("");
          setSelectedModel(fromEnv);
        } else if (models[0]) {
          saveOllamaModel(models[0]);
          setSelectedModel(models[0]);
        } else {
          saveOllamaModel("");
          setSelectedModel(data.model);
        }
        return fetchHealth();
      })
      .then((data) => setHealth({ ...data, models: data.models ?? [] }))
      .catch(() =>
        setHealth({
          ok: false,
          ollama: false,
          model: "",
          default_model: "",
          models: [],
          ollama_url: "",
          detail: "No se pudo contactar con la API. Arranca el backend en el puerto 8000.",
        }),
      );
  }, []);

  function pickModel(name: string) {
    saveOllamaModel(name);
    setSelectedModel(name);
    fetchHealth()
      .then((data) => setHealth({ ...data, models: data.models ?? [] }))
      .catch(() => undefined);
  }

  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [busy]);

  function resetDrag() {
    dragDepth.current = 0;
    setDrag(false);
  }

  async function handleFile(file: File | undefined) {
    if (!file) {
      setError("No se recibió ningún archivo. Prueba a hacer clic y elegir el CV.");
      return;
    }
    const check = isSupported(file);
    if (!check.ok) {
      setError(check.reason || "Archivo no válido.");
      return;
    }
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
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepth.current += 1;
          setDrag(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) resetDrag();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          resetDrag();
          const files = filesFromDataTransfer(e.dataTransfer);
          void handleFile(files[0]);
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
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <div className="pointer-events-none">
          {busy ? (
            <div className="flex flex-col items-center">
              <Spinner className="h-9 w-9 text-navy" />
              <p className="mt-4 text-lg font-semibold">Analizando tu CV…</p>
              <p className="mt-2 text-sm text-muted">
                Extracción + nota con Ollama. Lleva {elapsed}s — en un 7B suele ser 15–60s.
              </p>
            </div>
          ) : (
            <>
              <p className="text-lg font-semibold">{drag ? "Suelta el archivo" : "Arrastra tu CV aquí"}</p>
              <p className="mt-2 text-sm text-muted">o haz clic para seleccionar un archivo</p>
              <p className="mt-5 text-[11px] font-medium uppercase tracking-wider text-muted">
                PDF · DOCX · TXT · MD · máx. 5 MB
              </p>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={openSample}
          className="text-sm text-blue underline-offset-4 hover:underline"
        >
          Ver ejemplo de análisis →
        </button>
        <ModelStatus health={health} selected={selectedModel} onSelect={pickModel} />
      </div>

      {health && !health.ok && (
        <p className="mt-3 rounded-lg bg-orange/10 px-3 py-2 text-sm text-ink">{health.detail}</p>
      )}
      {error && <p className="mt-3 rounded-lg bg-alta/10 px-3 py-2 text-sm text-ink">{error}</p>}
    </div>
  );
}

function ModelStatus({
  health,
  selected,
  onSelect,
}: {
  health: HealthResponse | null;
  selected: string;
  onSelect: (name: string) => void;
}) {
  if (!health) {
    return <span className="text-[11px] font-medium text-muted">Comprobando Ollama…</span>;
  }
  const models = health.models ?? [];
  if (health.ollama && models.length > 0) {
    const value = models.includes(selected) ? selected : models[0];
    return (
      <label className="flex items-center gap-2 text-[11px] font-medium" title={health.detail}>
        <span className={health.ok ? "text-teal" : "text-alta"}>{health.ok ? "Ollama listo" : "Elige un modelo"}</span>
        <select
          className="max-w-48 rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-medium text-ink"
          value={value}
          onChange={(e) => onSelect(e.target.value)}
        >
          {models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <span className="text-[11px] font-medium text-alta" title={health.detail}>
      Ollama / API no listos
    </span>
  );
}
