from __future__ import annotations

import html
import re
from io import BytesIO

import pdfplumber

from app.parsers.pdf import parse_pdf

_SPLIT_X = 200.0
_Y_TOL = 3.5
_PAGE_RE = re.compile(r"^Page\s+\d+\s+of\s+\d+\s*$", re.I)

_RIGHT_HEADERS = {
    "extracto": "extracto",
    "about": "extracto",
    "summary": "extracto",
    "experiencia": "experiencia",
    "experience": "experiencia",
    "educación": "educacion",
    "educacion": "educacion",
    "education": "educacion",
}

_LEFT_HEADERS = {
    "contactar": "contacto",
    "contact": "contacto",
    "aptitudes principales": "aptitudes",
    "top skills": "aptitudes",
    "certifications": "certificaciones",
    "certificaciones": "certificaciones",
}


def parse_linkedin_pdf(data: bytes) -> str:
    """Reconstruye el PDF oficial «Save to PDF» de LinkedIn por columnas.

    El extractor por defecto mezcla la barra izquierda (aptitudes, certificados)
    con el extracto. Aquí van en bloques etiquetados para el modelo.
    """
    left, right = _column_lines(data)
    if len(right) < 4:
        text, _ = parse_pdf(data)
        return _clean(text)

    sections_right = _split_headers(right, _RIGHT_HEADERS)
    sections_left = _split_headers(left, _LEFT_HEADERS)

    name, headline, location = _header_block(sections_right.get("_pre", []))
    about = _join_paragraph(sections_right.get("extracto", []))
    experience = _join_keep_lines(sections_right.get("experiencia", []))
    education = _join_keep_lines(sections_right.get("educacion", []))
    contact = _join_keep_lines(sections_left.get("contacto", []))
    skills = _join_keep_lines(sections_left.get("aptitudes", []))
    certs = _join_keep_lines(sections_left.get("certificaciones", []))

    blocks = [
        "# Perfil LinkedIn (PDF export, columnas ya separadas)",
        _sec("Nombre", name),
        _sec("Titular", headline),
        _sec("Ubicación", location),
        _sec("Contacto", contact),
        _sec("Extracto / About", about),
        _sec("Experiencia", experience),
        _sec("Educación", education),
        _sec(
            "Aptitudes del PDF (sidebar de LinkedIn; suelen ser etiquetas genéricas, no el stack real)",
            skills,
        ),
        _sec("Certificaciones", certs),
    ]
    return "\n\n".join(b for b in blocks if b).strip() + "\n"


def _column_lines(data: bytes) -> tuple[list[str], list[str]]:
    left_all: list[str] = []
    right_all: list[str] = []
    with pdfplumber.open(BytesIO(data)) as pdf:
        for page in pdf.pages:
            words = page.extract_words() or []
            left_all.extend(_lines([w for w in words if float(w["x0"]) < _SPLIT_X]))
            right_all.extend(_lines([w for w in words if float(w["x0"]) >= _SPLIT_X]))
    return (
        [ln for ln in left_all if not _PAGE_RE.match(ln)],
        [ln for ln in right_all if not _PAGE_RE.match(ln)],
    )


def _lines(words: list[dict], y_tol: float = _Y_TOL) -> list[str]:
    if not words:
        return []
    ordered = sorted(words, key=lambda w: (round(float(w["top"]) / y_tol), float(w["x0"])))
    rows: list[list[dict]] = []
    current: list[dict] = []
    top: float | None = None
    for w in ordered:
        wt = float(w["top"])
        if top is None or abs(wt - top) <= y_tol:
            current.append(w)
            if top is None:
                top = wt
        else:
            rows.append(current)
            current = [w]
            top = wt
    if current:
        rows.append(current)
    out: list[str] = []
    for row in rows:
        row.sort(key=lambda x: float(x["x0"]))
        line = _clean(" ".join(x["text"] for x in row))
        if line:
            out.append(line)
    return out


def _split_headers(lines: list[str], table: dict[str, str]) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {"_pre": []}
    current = "_pre"
    for line in lines:
        key = table.get(_norm_header(line))
        if key:
            current = key
            sections.setdefault(current, [])
            continue
        sections.setdefault(current, []).append(line)
    return sections


def _norm_header(line: str) -> str:
    return re.sub(r"\s+", " ", line).strip().lower()


def _header_block(lines: list[str]) -> tuple[str, str, str]:
    body = [ln for ln in lines if ln.strip()]
    if not body:
        return "", "", ""
    name = body[0]
    rest = body[1:]
    location = ""
    if rest and "|" not in rest[-1] and len(rest[-1]) < 70:
        location = rest[-1]
        rest = rest[:-1]
    headline = _clean(" ".join(rest))
    headline = re.sub(r"\s*/\s*", "/", headline)
    headline = re.sub(r"\s+", " ", headline)
    return name, headline, location


def _join_paragraph(lines: list[str]) -> str:
    text = _clean(" ".join(ln.strip() for ln in lines if ln.strip()))
    text = re.sub(r"-\s+", "-", text)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"(?<![A-ZÁÉÍÓÚÑ])\.([A-ZÁÉÍÓÚÑ])", r". \1", text)
    return text


def _join_keep_lines(lines: list[str]) -> str:
    return "\n".join(_clean(ln) for ln in lines if ln.strip())


def _sec(title: str, body: str) -> str:
    body = (body or "").strip()
    if not body:
        return ""
    return f"## {title}\n{body}"


def _clean(text: str) -> str:
    text = html.unescape(text or "")
    text = text.replace("\xa0", " ")
    return re.sub(r"[ \t]+", " ", text).strip()
