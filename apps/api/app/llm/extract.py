from __future__ import annotations

import logging

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage

from app.config import settings
from app.llm.json_invoke import invoke_json
from app.llm.load_prompts import load_prompt
from app.schemas import CVData, CVLayout, SkillGroups

log = logging.getLogger("ats-killer")

_PERSONAL = {
    "full_name": "nombre",
    "name": "nombre",
    "headline": "cargo",
    "title": "cargo",
    "phone": "telefono",
    "location": "ubicacion",
}
_JOB = {
    "puesto": "cargo",
    "title": "cargo",
    "company": "empresa",
    "start_date": "fechaInicio",
    "end_date": "fechaFin",
    "current": "actual",
    "location": "ubicacion",
}
_EDU = {
    "institution": "institucion",
    "degree": "titulo",
    "field": "campo",
    "start_date": "fechaInicio",
    "end_date": "fechaFin",
}
_PROJ = {"name": "nombre", "description": "descripcion"}
_LANG = {"name": "idioma", "level": "nivel", "language": "idioma"}
_CERT = {"name": "nombre", "issuer": "emisor", "date": "fecha"}


def _rename(item: dict, aliases: dict[str, str]) -> dict:
    out = dict(item)
    for src, dst in aliases.items():
        if src in out and dst not in out:
            out[dst] = out.pop(src)
    return out


def _bullets(value: object) -> list[str]:
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    if isinstance(value, str) and value.strip():
        parts = [ln.lstrip("-• ").strip() for ln in value.splitlines()]
        return [p for p in parts if p]
    return []


def coerce_extracted(payload: dict) -> dict:
    data = dict(payload)
    personal = data.get("personalInfo") or data.get("personal") or {}
    if isinstance(personal, dict):
        data["personalInfo"] = _rename(personal, _PERSONAL)

    jobs = data.get("experiencia") or data.get("experience") or []
    if isinstance(jobs, list):
        cleaned = []
        for job in jobs:
            if not isinstance(job, dict):
                continue
            row = _rename(job, _JOB)
            if "bullets" not in row or not isinstance(row.get("bullets"), list):
                row["bullets"] = _bullets(row.get("descripcion") or row.get("description") or row.get("bullets"))
            cleaned.append(row)
        data["experiencia"] = cleaned

    skills = data.get("habilidades") or data.get("skills") or {}
    if isinstance(skills, list):
        data["habilidades"] = SkillGroups(tools=[str(s) for s in skills if str(s).strip()]).model_dump()
    elif isinstance(skills, dict):
        data["habilidades"] = {
            "languages": skills.get("languages") or [],
            "frameworks": skills.get("frameworks") or [],
            "databases": skills.get("databases") or [],
            "tools": skills.get("tools") or [],
            "practices": skills.get("practices") or [],
        }

    edus = data.get("educacion") or data.get("education") or []
    if isinstance(edus, list):
        data["educacion"] = [_rename(x, _EDU) for x in edus if isinstance(x, dict)]

    projs = data.get("proyectos") or data.get("projects") or []
    if isinstance(projs, list):
        data["proyectos"] = [_rename(x, _PROJ) for x in projs if isinstance(x, dict)]

    langs = data.get("idiomas") or data.get("languages") or []
    if isinstance(langs, list):
        data["idiomas"] = [_rename(x, _LANG) for x in langs if isinstance(x, dict)]

    certs = data.get("certificados") or data.get("certifications") or []
    if isinstance(certs, list):
        data["certificados"] = [_rename(x, _CERT) for x in certs if isinstance(x, dict)]

    data.pop("layout", None)
    return data


def _is_empty(cv: CVData) -> bool:
    return not (cv.personalInfo.nombre or "").strip() and not cv.experiencia and not any(
        [cv.habilidades.languages, cv.habilidades.frameworks, cv.habilidades.tools]
    )


def extract_cv(raw_text: str) -> CVData:
    clipped = raw_text[: settings.max_chars]
    prompt = load_prompt("extract")
    messages = [
        SystemMessage(content=prompt.system),
        HumanMessage(content=prompt.user.format(cv_text=clipped)),
    ]
    try:
        payload = coerce_extracted(invoke_json(messages))
        cv = CVData.model_validate(payload)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"El modelo no devolvió un CV estructurado válido ({exc}).",
        ) from exc

    cv.personalInfo.foto = ""
    cv.layout = CVLayout()
    if _is_empty(cv):
        log.warning("Extracted CV is empty (chars=%s)", len(clipped))
        raise HTTPException(
            status_code=502,
            detail="El modelo no extrajo datos del CV. Revisa el archivo (texto seleccionable) o prueba de nuevo.",
        )
    log.info("Extracted name=%r jobs=%s", cv.personalInfo.nombre, len(cv.experiencia))
    return cv
