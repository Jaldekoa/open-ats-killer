import { PROVIDERS, type HealthResponse } from "@open-ats-killer/shared";
import { useEffect, useState } from "react";
import { LLM_CHANGED_EVENT, OPEN_PROVIDER_EVENT, loadPrefs } from "../lib/llmSettings";
import { cachedHealth, ensureDefaults, getHealth, readiness } from "../lib/llmSetup";
import ProviderDialog from "./ProviderDialog";

const SHORT: Record<string, string> = { anthropic: "Claude", openai: "OpenAI", google: "Gemini", ollama: "Ollama" };

export default function ProviderButton() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const [apiDown, setApiDown] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setHealth(cachedHealth());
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

  const prefs = mounted ? loadPrefs() : { provider: "" as const, models: {}, ollamaUrl: "", remember: false };
  const state = mounted ? readiness(prefs) : { ready: false as const, reason: "" };
  const provider = prefs.provider;
  const configured = !apiDown && !!health && !!provider && state.ready;
  const label = apiDown
    ? "API sin conexión"
    : !health
      ? "IA…"
      : configured
        ? `${SHORT[provider]} · ${prefs.models[provider]}`
        : "Configura la IA";
  const shortLabel = configured ? SHORT[provider] : label;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!health}
        title={state.ready ? `Proveedor de IA: ${provider ? PROVIDERS[provider].label : ""}` : state.reason}
        className="flex min-w-0 max-w-60 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted transition hover:text-ink disabled:opacity-60 sm:text-xs"
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${state.ready && !apiDown ? "bg-teal" : "bg-orange"}`} />
        <span className="truncate sm:hidden">{shortLabel}</span>
        <span className="hidden truncate sm:inline">{label}</span>
      </button>
      <ProviderDialog open={open} health={health} onClose={() => setOpen(false)} />
    </>
  );
}
