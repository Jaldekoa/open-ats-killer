import { useEffect, useRef, useState } from "react";
import { PROVIDERS } from "@open-ats-killer/shared";
import { analyzeFile } from "../lib/api";
import { LLM_CHANGED_EVENT, loadPrefs, openProviderDialog } from "../lib/llmSettings";
import { getHealth, readiness } from "../lib/llmSetup";
import { sampleAnalysis } from "../lib/sample";
import { saveAnalysis } from "../lib/storage";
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
  const [maxMb, setMaxMb] = useState(5);

  useEffect(() => {
    getHealth()
      .then((h) => setMaxMb(h.max_upload_mb))
      .catch(() => undefined);
  }, []);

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
    const state = readiness();
    if (!state.ready) {
      setError(state.reason);
      openProviderDialog();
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
                Extracción + nota con {activeLabel()}. Lleva {elapsed}s — suele tardar entre 15 y 60 s.
              </p>
            </div>
          ) : (
            <>
              <p className="text-lg font-semibold">{drag ? "Suelta el archivo" : "Arrastra tu CV aquí"}</p>
              <p className="mt-2 text-sm text-muted">o haz clic para seleccionar un archivo</p>
              <p className="mt-5 text-[11px] font-medium uppercase tracking-wider text-muted">
                PDF · DOCX · TXT · MD · máx. {maxMb} MB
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
        <ProviderStatus />
      </div>

      {error && <p className="mt-3 rounded-lg bg-alta/10 px-3 py-2 text-sm text-ink">{error}</p>}
    </div>
  );
}

function activeLabel(): string {
  const p = loadPrefs().provider;
  return p ? PROVIDERS[p].label : "el modelo";
}

/** Qué modelo se va a usar, con acceso al diálogo «Proveedor de IA». */
function ProviderStatus() {
  const [, setTick] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const refresh = () => setTick((t) => t + 1);
    window.addEventListener(LLM_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(LLM_CHANGED_EVENT, refresh);
  }, []);
  if (!mounted) return <span className="text-[11px] font-medium text-muted">Comprobando IA…</span>;
  const prefs = loadPrefs();
  const state = readiness(prefs);
  return (
    <span className="flex items-center gap-2 text-[11px] font-medium">
      {state.ready && prefs.provider ? (
        <span className="text-teal" title={PROVIDERS[prefs.provider].label}>
          {prefs.models[prefs.provider]}
        </span>
      ) : (
        <span className="text-orange">{state.ready ? "" : state.reason}</span>
      )}
      <button type="button" onClick={openProviderDialog} className="text-blue underline-offset-4 hover:underline">
        {state.ready ? "Cambiar" : "Configurar"}
      </button>
    </span>
  );
}
