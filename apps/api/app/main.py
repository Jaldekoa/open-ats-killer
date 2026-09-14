from __future__ import annotations

import asyncio
import logging

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import model_is_available, settings
from app.llm.client import bind_model, current_model, reset_model
from app.llm.extract import extract_cv
from app.llm.linkedin import analyze_linkedin
from app.llm.match import match_cv_offer
from app.llm.oferta import analyze_offer
from app.llm.score import score_cv, to_breakdown
from app.llm.translate import translate_cv
from app.offer_input import resolve_offer
from app.parsers import parse_upload
from app.parsers.linkedin_pdf import parse_linkedin_pdf
from app.schemas import (
    AnalysisResult,
    CVData,
    FormatSignals,
    HealthResponse,
    LinkedInResult,
    MatchRequest,
    MatchResult,
    OfferRequest,
    OfferResult,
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


@app.middleware("http")
async def ollama_model_header(request: Request, call_next):
    token = bind_model(request.headers.get("x-ollama-model"))
    try:
        return await call_next(request)
    finally:
        reset_model(token)


def _edited_signals() -> FormatSignals:
    return FormatSignals(file_type="edited", extraction_quality="good")


async def _require_ollama() -> None:
    status = await health()
    if not status.ok:
        raise HTTPException(status_code=503, detail=status.detail)


def _analyze_text(text: str, signals: FormatSignals) -> AnalysisResult:
    return _analyze_structured(extract_cv(text), signals)


def _analyze_structured(cv: CVData, signals: FormatSignals) -> AnalysisResult:
    stats = compute_stats(cv, signals)
    judged = score_cv(cv, signals, stats)
    parsed = flatten_skills(cv)
    extra = [s.strip() for s in (judged.skills_detected or []) if s.strip()]
    skills = list(dict.fromkeys([*parsed, *extra]))
    return AnalysisResult(
        cv=cv,
        score=to_breakdown(judged),
        stats=stats,
        improvements=judged.improvements[:10],
        seniority=judged.seniority,
        skills_detected=skills,
        format_signals=signals,
        model=current_model(),
    )


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    model = current_model()
    url = settings.ollama_url
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            res = await client.get(url.rstrip("/") + "/api/tags")
            res.raise_for_status()
            names = [
                str(m.get("name") or m.get("model") or "")
                for m in res.json().get("models", [])
            ]
            names = [n for n in names if n]
        if not names:
            return HealthResponse(
                ok=False,
                ollama=True,
                model=model,
                default_model=settings.ollama_model,
                models=[],
                ollama_url=url,
                detail=(
                    "Ollama responde, pero no hay ningún modelo descargado. "
                    f"Ejecuta: ollama pull {settings.ollama_model}"
                ),
            )
        if not model_is_available(model, names):
            return HealthResponse(
                ok=False,
                ollama=True,
                model=model,
                default_model=settings.ollama_model,
                models=names,
                ollama_url=url,
                detail=f"Ollama responde, pero falta el modelo {model}. Ejecuta: ollama pull {model}",
            )
        return HealthResponse(
            ok=True,
            ollama=True,
            model=model,
            default_model=settings.ollama_model,
            models=names,
            ollama_url=url,
            detail="Listo",
        )
    except Exception as exc:  # noqa: BLE001
        return HealthResponse(
            ok=False,
            ollama=False,
            model=model,
            default_model=settings.ollama_model,
            models=[],
            ollama_url=url,
            detail=f"No se pudo conectar con Ollama en {url}. Instálalo y arranca `ollama serve`. ({exc})",
        )


@app.post("/api/analyze", response_model=AnalysisResult)
async def analyze(file: UploadFile = File(...)) -> AnalysisResult:
    await _require_ollama()
    text, signals = await parse_upload(file)
    log.info("Parsed %s (%s chars)", file.filename, signals.char_count)
    return await asyncio.to_thread(_analyze_text, text, signals)


@app.post("/api/score", response_model=AnalysisResult)
async def rescore(body: ScoreRequest) -> AnalysisResult:
    await _require_ollama()
    signals = body.format_signals or _edited_signals()
    return await asyncio.to_thread(_analyze_structured, body.cv, signals)


@app.post("/api/translate", response_model=CVData)
async def translate(body: TranslateRequest):
    await _require_ollama()
    return await asyncio.to_thread(translate_cv, body.cv, body.target)


@app.post("/api/linkedin", response_model=LinkedInResult)
async def linkedin(file: UploadFile = File(...)) -> LinkedInResult:
    await _require_ollama()
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="El archivo está vacío.")
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=400, detail=f"El archivo supera {settings.max_upload_mb} MB.")
    name = (file.filename or "").lower()
    mime = (file.content_type or "").split(";")[0].strip().lower()
    if not name.endswith(".pdf") and mime not in {"application/pdf", "application/x-pdf"}:
        raise HTTPException(status_code=400, detail="Sube el PDF de LinkedIn (Más → Guardar en PDF).")
    text = parse_linkedin_pdf(data)
    if not text.strip():
        raise HTTPException(status_code=422, detail="No se pudo extraer texto del PDF de LinkedIn.")
    log.info("LinkedIn PDF %s (%s chars)", file.filename, len(text))
    return await asyncio.to_thread(analyze_linkedin, text)


@app.post("/api/match", response_model=MatchResult)
async def match(body: MatchRequest) -> MatchResult:
    await _require_ollama()
    oferta = body.oferta.strip()
    if len(oferta) < 40:
        raise HTTPException(status_code=400, detail="Pega un texto de oferta más largo.")
    return await asyncio.to_thread(match_cv_offer, body.cv, oferta[: settings.max_chars])


@app.post("/api/oferta", response_model=OfferResult)
async def oferta(body: OfferRequest) -> OfferResult:
    await _require_ollama()
    text = await resolve_offer(texto=body.texto, url=body.url)
    return await asyncio.to_thread(analyze_offer, text)


@app.post("/api/oferta/file", response_model=OfferResult)
async def oferta_file(file: UploadFile = File(...)) -> OfferResult:
    await _require_ollama()
    text = await resolve_offer(file=file)
    return await asyncio.to_thread(analyze_offer, text)


@app.post("/api/match/file", response_model=MatchResult)
async def match_file(
    oferta: str = Form(""),
    oferta_url: str = Form(""),
    cv_file: UploadFile | None = File(None),
    oferta_file: UploadFile | None = File(None),
    cv_json: str = Form(""),
) -> MatchResult:
    await _require_ollama()
    if cv_file is not None and cv_file.filename:
        text, _signals = await parse_upload(cv_file)
        cv = await asyncio.to_thread(extract_cv, text)
    elif cv_json.strip():
        cv = CVData.model_validate_json(cv_json)
    else:
        raise HTTPException(status_code=400, detail="Sube un CV o usa el del editor.")
    offer_text = await resolve_offer(
        texto=oferta,
        url=oferta_url,
        file=oferta_file if oferta_file and oferta_file.filename else None,
    )
    return await asyncio.to_thread(match_cv_offer, cv, offer_text)
