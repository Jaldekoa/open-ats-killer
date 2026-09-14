from __future__ import annotations

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage

from app.config import settings
from app.llm.client import current_model
from app.llm.json_invoke import invoke_json
from app.llm.load_prompts import load_prompt
from app.schemas import OfferResult


def analyze_offer(oferta: str) -> OfferResult:
    prompt = load_prompt("oferta")
    messages = [
        SystemMessage(content=prompt.system),
        HumanMessage(content=prompt.user.format(oferta=oferta[: settings.max_chars])),
    ]
    try:
        payload = invoke_json(messages)
        result = OfferResult.model_validate(payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"El modelo no analizó la oferta ({exc}).") from exc
    result.model = current_model()
    return result
