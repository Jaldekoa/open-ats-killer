from __future__ import annotations

import math
import re

from app.schemas import AnalysisStats, CVData, FormatSignals
from app.scoring.skills import flatten_skills


def draft_text(cv: CVData) -> str:
    p = cv.personalInfo
    chunks: list[str] = [
        p.nombre,
        p.cargo,
        p.email,
        p.telefono,
        p.linkedin,
        p.ubicacion,
        p.website,
        cv.resumen,
    ]
    for job in cv.experiencia:
        chunks.extend([job.empresa, job.cargo, job.ubicacion, job.fechaInicio, job.fechaFin])
        chunks.extend(job.bullets)
    for proj in cv.proyectos:
        chunks.extend([proj.nombre, proj.descripcion, proj.url])
    for edu in cv.educacion:
        chunks.extend([edu.institucion, edu.titulo, edu.campo, *edu.logros])
    for cert in cv.certificados:
        chunks.extend([cert.nombre, cert.emisor, cert.fecha])
    chunks.extend(flatten_skills(cv))
    for lang in cv.idiomas:
        chunks.extend([lang.idioma, lang.nivel])
    return " ".join(c for c in chunks if c)


def word_count(text: str) -> int:
    return len(re.findall(r"\w+", text, flags=re.UNICODE))


def compute_stats(cv: CVData, signals: FormatSignals | None = None) -> AnalysisStats:
    text = draft_text(cv)
    words = word_count(text)
    if signals and signals.file_type not in {"edited", "unknown"} and signals.page_count:
        pages = signals.page_count
    else:
        pages = max(1, math.ceil(words / 450)) if words else 1
    skills = flatten_skills(cv)
    lower = text.lower()
    hits = sum(lower.count(s.lower()) for s in skills if len(s) > 1)
    density = round(100 * hits / max(words, 1), 1)
    return AnalysisStats(words=words, pages=pages, keyword_density=density)


def score_label(overall: int) -> str:
    if overall >= 85:
        return "Excelente"
    if overall >= 75:
        return "Bueno"
    if overall >= 55:
        return "Mejorable"
    return "Crítico"


def first_name(cv: CVData) -> str:
    return (cv.personalInfo.nombre or "tú").strip().split(" ")[0]


def fallback_summary(cv: CVData, overall: int, seniority: str) -> str:
    name = first_name(cv)
    label = score_label(overall).lower()
    return (
        f"Hola {name}, tu CV alcanza un {overall} sobre 100 en compatibilidad ATS "
        f"({label}). Nivel estimado: {seniority or '—'}. "
        "Revisa las mejoras de abajo; las de prioridad alta son las que más mueven la nota."
    )
