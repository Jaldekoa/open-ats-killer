import { useEffect, useState } from "react";
import { rescoreCV, translateCV } from "../lib/api";
import { downloadMarkdown, downloadPDF } from "../lib/export";
import { computeStats } from "../lib/heuristics";
import {
  loadAnalysis,
  loadCvLang,
  loadDraft,
  loadFoto,
  saveAnalysis,
  saveCvLang,
  saveDraft,
  saveFoto,
} from "../lib/storage";
import type { AnalysisResult, CVData, CvLang } from "../lib/types";
import { emptyCV, normalizeCV } from "../lib/types";
import CVPreview from "./CVPreview";
import FieldPanel from "./FieldPanel";
import Spinner from "./Spinner";

function emptyAnalysis(cv: CVData): AnalysisResult {
  return {
    cv,
    score: { overall: 0, keywords: 0, format: 0, experience: 0, stack: 0, label: "", summary: "" },
    stats: computeStats(cv),
    improvements: [],
    seniority: "",
    skills_detected: [],
    format_signals: {
      file_type: "edited",
      page_count: 1,
      has_tables: false,
      has_images: false,
      has_multi_column: false,
      char_count: 0,
      extraction_quality: "good",
    },
    model: "",
  };
}

export default function EditorApp() {
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [foto, setFoto] = useState("");
  const [lang, setLang] = useState<CvLang>("es");
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState<"ia" | "tr" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [sheetPages, setSheetPages] = useState(1);

  useEffect(() => {
    const analysis = loadAnalysis();
    const draft = loadDraft();
    const storedFoto = loadFoto();
    let cv = normalizeCV(draft || analysis?.cv || emptyCV());
    if (storedFoto && !cv.personalInfo.foto) {
      cv = { ...cv, personalInfo: { ...cv.personalInfo, foto: storedFoto } };
    }
    if (analysis) {
      setData({ ...analysis, cv });
    } else {
      setData(emptyAnalysis(cv));
    }
    setFoto(cv.personalInfo.foto || storedFoto || "");
    setLang(loadCvLang());
    setReady(true);
  }, []);

  function updateCV(cv: CVData) {
    if (!data) return;
    const next = { ...data, cv, stats: computeStats(cv, data.format_signals) };
    setData(next);
    saveDraft(cv);
    saveAnalysis(next);
    setSaved(true);
  }

  async function reanalyze() {
    if (!data) return;
    setBusy("ia");
    setError(null);
    try {
      const next = await rescoreCV(data.cv, { ...data.format_signals, file_type: "edited" });
      const merged = {
        ...next,
        cv: {
          ...next.cv,
          layout: data.cv.layout,
          certificados: data.cv.certificados,
          personalInfo: { ...next.cv.personalInfo, foto },
        },
      };
      setData(merged);
      saveAnalysis(merged);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo reanalizar.");
    } finally {
      setBusy(null);
    }
  }

  async function translate(target: CvLang) {
    if (!data || target === lang) {
      setLang(target);
      saveCvLang(target);
      return;
    }
    setLang(target);
    saveCvLang(target);
    setBusy("tr");
    setError(null);
    try {
      const cv = await translateCV(data.cv, target);
      updateCV({
        ...cv,
        layout: data.cv.layout,
        personalInfo: { ...cv.personalInfo, foto },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo traducir.");
    } finally {
      setBusy(null);
    }
  }

  if (!ready || !data) {
    return <div className="grid min-h-[50vh] place-items-center text-sm text-muted">Cargando editor…</div>;
  }

  const stats = computeStats(data.cv);

  return (
    <div className="relative min-h-screen">
      {busy === "ia" && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-page/80 backdrop-blur-[2px]">
          <Spinner className="h-10 w-10 text-navy" />
          <p className="mt-4 text-sm font-semibold text-ink">Recalculando la nota con IA…</p>
          <p className="mt-1 text-xs text-muted">El modelo está leyendo el CV. Suele tardar 15–60s.</p>
        </div>
      )}
      <div className="no-print bg-navy text-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold">Editor de CV</h1>
            <span className="inline-flex h-11 w-11 flex-col items-center justify-center rounded-lg bg-white text-navy">
              <span className="text-sm font-bold leading-none">{data.score.overall}</span>
              <span className="text-[8px] font-semibold tracking-wider">ATS</span>
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6 lg:grid-cols-[minmax(340px,460px)_minmax(0,1fr)]">
        <div id="campos" className="min-w-0 scroll-mt-4">
          <div className="mb-3 flex items-center justify-between text-xs text-muted">
            <span>
              {stats.words} palabras · {sheetPages} página{sheetPages === 1 ? "" : "s"}
            </span>
            <span className="text-teal">{saved ? "✓ Guardado" : "Sin guardar"}</span>
          </div>

          <div className="card mb-4 p-4">
            <p className="lbl">Idioma CV</p>
            <div className="mb-3 inline-flex rounded-full bg-page p-0.5 text-xs font-semibold">
              <button
                type="button"
                className={`rounded-full px-3 py-1 ${lang === "en" ? "bg-navy text-white" : "text-muted"}`}
                onClick={() => void translate("en")}
              >
                English
              </button>
              <button
                type="button"
                className={`rounded-full px-3 py-1 ${lang === "es" ? "bg-navy text-white" : "text-muted"}`}
                onClick={() => void translate("es")}
              >
                Español
              </button>
            </div>
            <button
              type="button"
              disabled={busy === "tr"}
              onClick={() => void translate(lang === "en" ? "es" : "en")}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-teal/30 bg-teal/5 py-2 text-xs font-semibold text-teal disabled:opacity-50"
            >
              {busy === "tr" ? "Traduciendo…" : "Traducir contenido con IA"}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy === "pdf"}
                onClick={() => {
                  setBusy("pdf");
                  setError(null);
                  void downloadPDF(data.cv)
                    .catch((err) => setError(err instanceof Error ? err.message : "No se pudo generar el PDF."))
                    .finally(() => setBusy(null));
                }}
                className="flex-1 rounded-xl bg-navy py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {busy === "pdf" ? "Preparando PDF…" : "Descargar PDF"}
              </button>
              <button
                type="button"
                onClick={() => downloadMarkdown(data.cv)}
                className="flex-1 rounded-xl border border-line py-2 text-xs font-semibold"
              >
                Markdown
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-muted">
              PDF con texto real, legible por los ATS. En el diálogo elige «Guardar como PDF».
            </p>
            {error && <p className="mt-2 text-xs text-alta">{error}</p>}
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void reanalyze()}
              className="mt-3 flex w-full items-center justify-center gap-2 text-center text-[11px] text-muted underline-offset-2 hover:underline disabled:opacity-50"
            >
              {busy === "ia" && <Spinner className="h-3.5 w-3.5" />}
              {busy === "ia" ? "Recalculando la nota…" : "Recalcular nota con IA"}
            </button>
          </div>

          <FieldPanel
            cv={data.cv}
            onChange={updateCV}
            foto={foto}
            onFoto={(v) => {
              setFoto(v);
              saveFoto(v);
              updateCV({ ...data.cv, personalInfo: { ...data.cv.personalInfo, foto: v } });
            }}
          />
        </div>

        <div
          id="vista-previa"
          className={`min-w-0 scroll-mt-4 ${sheetPages <= 1 ? "lg:sticky lg:top-4 lg:self-start" : "lg:self-start"}`}
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Vista previa</p>
            <a href="#campos" className="text-[11px] font-semibold text-blue lg:hidden">
              ↑ Volver a los campos
            </a>
          </div>
          <CVPreview cv={data.cv} foto={foto} lang={lang} onPageCount={setSheetPages} />
        </div>
      </div>
      <a
        href="#vista-previa"
        className="no-print fixed bottom-4 right-4 z-30 rounded-full bg-navy px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-navy/20 lg:hidden"
      >
        Ver vista previa
      </a>
    </div>
  );
}
