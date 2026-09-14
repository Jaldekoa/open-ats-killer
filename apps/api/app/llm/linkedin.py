from __future__ import annotations

import re

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage

from app.config import settings
from app.llm.client import current_model
from app.llm.json_invoke import invoke_json
from app.llm.load_prompts import load_prompt
from app.llm.score import _fix_greeting
from app.schemas import CVData, LinkedInResult, PersonalInfo

_PLACEHOLDER = {
    "el candidato",
    "candidato",
    "maría",
    "maria",
    "juan",
    "nombre",
    "apellido",
    "nombre apellido",
}
_NAME_HEADING = re.compile(r"^## Nombre\s*\n(.+)$", re.MULTILINE)


def analyze_linkedin(profile_text: str) -> LinkedInResult:
    prompt = load_prompt("linkedin")
    messages = [
        SystemMessage(content=prompt.system),
        HumanMessage(content=prompt.user.format(profile_text=profile_text[: settings.max_chars])),
    ]
    try:
        payload = invoke_json(messages)
        result = LinkedInResult.model_validate(payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"El modelo no analizó el perfil ({exc}).") from exc

    nombre = _resolve_nombre(result.nombre, profile_text)
    if nombre:
        result.nombre = nombre
        result.score.summary = _fix_greeting(
            result.score.summary,
            CVData(personalInfo=PersonalInfo(nombre=nombre)),
        )
    if not result.score.summary:
        first = nombre.split()[0] if nombre else ""
        hello = f"Hola {first}, " if first else ""
        result.score.summary = f"{hello}revisa el informe: el PDF de LinkedIn se analizó."
    result.model = current_model()
    result.improvements = result.improvements[:8]
    if not result.pdf_no_incluye:
        result.pdf_no_incluye = [
            "Recomendaciones de terceros",
            "Número de validaciones (endorsements)",
            "Skills fijadas (pinned)",
            "Actividad y publicaciones",
            "OpenToWork",
        ]
    return result


def _resolve_nombre(raw: str, profile_text: str) -> str:
    name = (raw or "").strip()
    if name and name.lower() not in _PLACEHOLDER and "candidato" not in name.lower():
        return name
    match = _NAME_HEADING.search(profile_text or "")
    if match:
        return match.group(1).strip()
    return name
