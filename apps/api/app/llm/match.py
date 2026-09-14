from __future__ import annotations

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage

from app.config import settings
from app.llm.client import current_model
from app.llm.json_invoke import invoke_json
from app.llm.load_prompts import load_prompt
from app.llm.score import _fix_greeting
from app.schemas import CVData, MatchResult


def match_cv_offer(cv: CVData, oferta: str) -> MatchResult:
    prompt = load_prompt("match")
    nombre = (cv.personalInfo.nombre or "").strip().split()[0] or "tú"
    messages = [
        SystemMessage(content=prompt.system),
        HumanMessage(
            content=prompt.user.format(
                nombre=nombre,
                cv_json=cv.model_dump_json(indent=2),
                oferta=oferta[: settings.max_chars],
            )
        ),
    ]
    try:
        payload = invoke_json(messages)
        result = MatchResult.model_validate(payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"El modelo no calculó el match ({exc}).") from exc
    result.summary = _fix_greeting(result.summary, cv)
    result.model = current_model()
    result.gaps = result.gaps[:6]
    result.cambios = result.cambios[:8]
    return result
