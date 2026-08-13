from __future__ import annotations

import math
import re

from app.schemas import AnalysisStats, CVData, FormatSignals


def flatten_skills(cv: CVData) -> list[str]:
    h = cv.habilidades
    seen: set[str] = set()
    out: list[str] = []
    for group in (h.languages, h.frameworks, h.databases, h.tools, h.practices):
        for item in group:
            key = item.strip()
            if not key:
                continue
            low = key.lower()
            if low in seen:
                continue
            seen.add(low)
            out.append(key)
    return out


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


__all__ = ["flatten_skills", "compute_stats", "draft_text"]
