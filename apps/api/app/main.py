from __future__ import annotations

import logging

import httpx
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.llm.extract import extract_cv
from app.llm.score import score_cv, to_breakdown
from app.llm.translate import translate_cv
from app.parsers import parse_upload
from app.schemas import (
    AnalysisResult,
    CVData,
    FormatSignals,
    HealthResponse,
    ScoreRequest,
    TranslateRequest,
)
from app.scoring.stats import compute_stats, flatten_skills

log = logging.getLogger("ats-killer")
logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title="Open ATS Killer API",
    version="0.3.0",
    description="Extrae y puntúa CVs en local con Ollama. No almacena archivos.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _edited_signals() -> FormatSignals:
    return FormatSignals(file_type="edited", extraction_quality="good")


def _analyze_structured(cv: CVData, signals: FormatSignals) -> AnalysisResult:
    stats = compute_stats(cv, signals)
    judged = score_cv(cv, signals, stats)
    skills = judged.skills_detected or flatten_skills(cv)
    return AnalysisResult(
        cv=cv,
        score=to_breakdown(judged),
        stats=stats,
        improvements=judged.improvements[:10],
        seniority=judged.seniority,
        skills_detected=list(dict.fromkeys(s.strip() for s in skills if s.strip())),
        format_signals=signals,
        model=settings.ollama_model,
    )


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    url = settings.ollama_base_url.rstrip("/") + "/api/tags"
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            res = await client.get(url)
            res.raise_for_status()
            names = [m.get("name", "") for m in res.json().get("models", [])]
        has_model = any(
            settings.ollama_model == n
            or n.startswith(settings.ollama_model + ":")
            or settings.ollama_model.split(":")[0] == n.split(":")[0]
            for n in names
        )
        if not has_model:
            return HealthResponse(
                ok=False,
                ollama=True,
                model=settings.ollama_model,
                ollama_url=settings.ollama_base_url,
                detail=f"Ollama responde, pero falta el modelo {settings.ollama_model}. Ejecuta: ollama pull {settings.ollama_model}",
            )
        return HealthResponse(
            ok=True,
            ollama=True,
            model=settings.ollama_model,
            ollama_url=settings.ollama_base_url,
            detail="Listo",
        )
    except Exception as exc:  # noqa: BLE001
        return HealthResponse(
            ok=False,
            ollama=False,
            model=settings.ollama_model,
            ollama_url=settings.ollama_base_url,
            detail=f"No se pudo conectar con Ollama en {settings.ollama_base_url}. Instálalo y arranca `ollama serve`. ({exc})",
        )


@app.post("/api/analyze", response_model=AnalysisResult)
async def analyze(file: UploadFile = File(...)) -> AnalysisResult:
    status = await health()
    if not status.ok:
        raise HTTPException(status_code=503, detail=status.detail)
    text, signals = await parse_upload(file)
    log.info("Parsed %s (%s chars)", file.filename, signals.char_count)
    cv = extract_cv(text)
    return _analyze_structured(cv, signals)


@app.post("/api/score", response_model=AnalysisResult)
async def rescore(body: ScoreRequest) -> AnalysisResult:
    status = await health()
    if not status.ok:
        raise HTTPException(status_code=503, detail=status.detail)
    signals = body.format_signals or _edited_signals()
    return _analyze_structured(body.cv, signals)


@app.post("/api/translate", response_model=CVData)
async def translate(body: TranslateRequest):
    status = await health()
    if not status.ok:
        raise HTTPException(status_code=503, detail=status.detail)
    return translate_cv(body.cv, body.target)
