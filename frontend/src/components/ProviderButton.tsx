import { PROVIDERS, type HealthResponse } from "@open-ats-killer/shared";
import { useEffect, useState } from "react";
import { LLM_CHANGED_EVENT, OPEN_PROVIDER_EVENT, loadPrefs } from "../lib/llmSettings";
import { ensureDefaults, getHealth, readiness } from "../lib/llmSetup";
import ProviderDialog from "./ProviderDialog";

const SHORT: Record<string, string> = { anthropic: "Claude", openai: "OpenAI", google: "Gemini", ollama: "Ollama" };

/** Botón de la cabecera: muestra el modelo activo y abre el diálogo «Proveedor de IA». */
export default function ProviderButton() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const [apiDown, setApiDown] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    getHealth()
      .then((h) => {
        setHealth(h);
        return ensureDefaults();
      })
      .catch(() => setApiDown(true));
    const refresh = () => setTick((t) => t + 1);
    const openDialog = () => setOpen(true);
    window.addEventListener(LLM_CHANGED_EVENT, refresh);
    window.addEventListener(OPEN_PROVIDER_EVENT, openDialog);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(LLM_CHANGED_EVENT, refresh);
      window.removeEventListener(OPEN_PROVIDER_EVENT, openDialog);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  // En el render del servidor no hay localStorage: se pinta igual que antes de hidratar.
  const prefs = mounted ? loadPrefs() : { provider: "" as const, models: {}, ollamaUrl: "", remember: false };
  const state = mounted ? readiness(prefs) : { ready: false as const, reason: "" };
  const provider = prefs.provider;
  const label = apiDown
    ? "API sin conexión"
    : !health
      ? "IA…"
      : provider && state.ready
        ? `${SHORT[provider]} · ${prefs.models[provider]}`
        : "Configura la IA";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!health}
        title={state.ready ? `Proveedor de IA: ${provider ? PROVIDERS[provider].label : ""}` : state.reason}
        className={`flex max-w-56 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
          state.ready && !apiDown ? "border-line text-ink hover:border-blue" : "border-orange/40 bg-orange/10 text-orange"
        }`}
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${state.ready && !apiDown ? "bg-teal" : "bg-orange"}`} />
        <span className="truncate">{label}</span>
      </button>
      <ProviderDialog open={open} health={health} onClose={() => setOpen(false)} />
    </>
  );
}
