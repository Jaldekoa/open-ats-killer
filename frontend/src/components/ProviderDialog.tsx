import { PROVIDERS, type HealthResponse, type ProviderId } from "@open-ats-killer/shared";
import { useEffect, useRef, useState } from "react";
import { fetchModels } from "../lib/api";
import { forgetApiKeys, loadApiKey, loadPrefs, saveApiKey, savePrefs } from "../lib/llmSettings";
import Spinner from "./Spinner";

interface Props {
  open: boolean;
  health: HealthResponse | null;
  onClose: () => void;
}

const OTHER = "__other__";

/** Diálogo para elegir proveedor, API key, modelo y host de Ollama. */
export default function ProviderDialog({ open, health, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const providers = health?.providers ?? [];

  const [provider, setProvider] = useState<ProviderId>("ollama");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(false);
  const [ollamaUrl, setOllamaUrl] = useState("");
  const [model, setModel] = useState("");
  const [customModel, setCustomModel] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Abrir/cerrar el <dialog> nativo y cargar lo guardado al abrir.
  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      const prefs = loadPrefs();
      const initial = prefs.provider && providers.includes(prefs.provider) ? prefs.provider : (health?.default_provider ?? "ollama");
      setRemember(prefs.remember);
      setOllamaUrl(prefs.ollamaUrl);
      selectProvider(initial, prefs.models[initial] ?? "");
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function selectProvider(id: ProviderId, savedModel?: string) {
    setProvider(id);
    setApiKey(loadApiKey(id));
    setShowKey(false);
    setModels([]);
    setError(null);
    const m = savedModel ?? loadPrefs().models[id] ?? "";
    setModel(m);
    setCustomModel(false);
    const info = PROVIDERS[id];
    if (!info.needsKey || loadApiKey(id)) {
      void loadModels(id, loadApiKey(id), id === "ollama" ? loadPrefs().ollamaUrl : "", m);
    }
  }

  async function loadModels(id = provider, key = apiKey, url = ollamaUrl, current = model) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchModels({
        provider: id,
        apiKey: PROVIDERS[id].needsKey ? key.trim() : undefined,
        ollamaUrl: id === "ollama" ? url.trim() : undefined,
      });
      setModels(res.models);
      if (!current || !res.models.includes(current)) {
        if (current) {
          setCustomModel(true);
        } else {
          setModel(res.recommended);
          setCustomModel(false);
        }
      } else {
        setCustomModel(false);
      }
    } catch (err) {
      setModels([]);
      setError(err instanceof Error ? err.message : "No se pudieron cargar los modelos.");
    } finally {
      setLoading(false);
    }
  }

  function save() {
    const info = PROVIDERS[provider];
    if (info.needsKey && !apiKey.trim()) {
      setError(`Falta la API key de ${info.label}.`);
      return;
    }
    if (!model.trim()) {
      setError("Elige un modelo (pulsa «Cargar modelos»).");
      return;
    }
    const prefs = loadPrefs();
    prefs.provider = provider;
    prefs.models = { ...prefs.models, [provider]: model.trim() };
    prefs.ollamaUrl = ollamaUrl.trim();
    prefs.remember = remember;
    if (info.needsKey) saveApiKey(provider, apiKey, remember);
    savePrefs(prefs);
    onClose();
  }

  function forget() {
    forgetApiKeys();
    setApiKey("");
    setModels([]);
  }

  const info = PROVIDERS[provider];
  const canCustomOllama = health?.ollama_custom_url ?? false;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl p-0 text-ink shadow-2xl backdrop:bg-navy/40"
    >
      <form
        method="dialog"
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Proveedor de IA</h2>
            <p className="mt-1 text-sm text-muted">Elige qué modelo analiza tu CV.</p>
          </div>
          <button type="button" onClick={onClose} className="text-xl leading-none text-muted hover:text-ink" aria-label="Cerrar">
            ×
          </button>
        </div>

        <fieldset>
          <legend className="lbl">Proveedor</legend>
          <div className="grid grid-cols-2 gap-2">
            {providers.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => selectProvider(id)}
                aria-pressed={id === provider}
                className={`rounded-xl border px-3 py-2 text-left text-sm font-medium transition ${
                  id === provider ? "border-blue bg-blue/5 text-ink" : "border-line text-muted hover:text-ink"
                }`}
              >
                {PROVIDERS[id].label}
              </button>
            ))}
          </div>
        </fieldset>

        {info.needsKey && (
          <div className="mt-4">
            <label className="lbl" htmlFor="llm-key">
              API key
            </label>
            <div className="flex gap-2">
              <input
                id="llm-key"
                className="field font-mono"
                type={showKey ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder={info.keyPlaceholder}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                onBlur={() => apiKey.trim() && !models.length && void loadModels()}
              />
              <button type="button" className="rounded-lg border border-line px-2 text-xs text-muted hover:text-ink" onClick={() => setShowKey((v) => !v)}>
                {showKey ? "Ocultar" : "Ver"}
              </button>
            </div>
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Recordar en este navegador
            </label>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {remember
                ? "La key se guarda en este navegador hasta que la borres. No la marques en un equipo compartido."
                : "La key solo dura mientras tengas esta pestaña abierta."}{" "}
              Viaja con cada petición a este servidor, que la reenvía a {info.label}; el servidor no la guarda.{" "}
              {info.keyUrl && (
                <a className="text-blue underline-offset-2 hover:underline" href={info.keyUrl} target="_blank" rel="noreferrer">
                  Consigue tu key
                </a>
              )}
            </p>
          </div>
        )}

        {provider === "ollama" && (
          <div className="mt-4">
            <label className="lbl" htmlFor="llm-ollama-url">
              Dirección de Ollama
            </label>
            <input
              id="llm-ollama-url"
              className="field font-mono"
              placeholder={health?.ollama_default_url || "http://127.0.0.1:11434"}
              value={ollamaUrl}
              disabled={!canCustomOllama}
              onChange={(e) => setOllamaUrl(e.target.value)}
              onBlur={() => void loadModels()}
            />
            <p className="mt-2 text-xs text-muted">
              {canCustomOllama
                ? "Vacío = la del servidor. La dirección la usa el backend, así que debe ser accesible desde él."
                : "Este servidor solo usa su propio Ollama."}
            </p>
          </div>
        )}

        <div className="mt-4">
          <div className="flex items-end justify-between gap-2">
            <label className="lbl" htmlFor="llm-model">
              Modelo
            </label>
            <button
              type="button"
              onClick={() => void loadModels()}
              disabled={loading || (info.needsKey && !apiKey.trim())}
              className="mb-1 text-xs text-blue underline-offset-2 hover:underline disabled:text-muted disabled:no-underline"
            >
              {loading ? "Cargando…" : models.length ? "Actualizar lista" : "Cargar modelos"}
            </button>
          </div>
          {loading && !models.length ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Spinner className="h-4 w-4" /> Preguntando a {info.label}…
            </p>
          ) : (
            <>
              {models.length > 0 && (
                <select
                  id="llm-model"
                  className="field"
                  value={customModel ? OTHER : model}
                  onChange={(e) => {
                    if (e.target.value === OTHER) {
                      setCustomModel(true);
                    } else {
                      setCustomModel(false);
                      setModel(e.target.value);
                    }
                  }}
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value={OTHER}>Otro…</option>
                </select>
              )}
              {(customModel || !models.length) && (
                <input
                  id={models.length ? "llm-model-custom" : "llm-model"}
                  className={`field font-mono ${models.length ? "mt-2" : ""}`}
                  placeholder={models.length ? "Nombre exacto del modelo" : "Carga la lista o escribe el nombre del modelo"}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              )}
            </>
          )}
          {models.length > 0 && provider !== "ollama" && (
            <p className="mt-2 text-xs text-muted">Lista que da {info.label} para tu key. Los modelos grandes cuestan más por análisis.</p>
          )}
        </div>

        {error && <p className="mt-4 rounded-lg bg-alta/10 px-3 py-2 text-sm">{error}</p>}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={forget} className="text-xs text-muted underline-offset-2 hover:text-alta hover:underline">
            Borrar keys guardadas
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-sm text-muted hover:text-ink">
              Cancelar
            </button>
            <button type="submit" className="rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navy-2">
              Guardar
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
