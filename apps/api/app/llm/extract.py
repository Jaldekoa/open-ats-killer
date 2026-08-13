from __future__ import annotations

import json
import re

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import ValidationError

from app.config import settings
from app.llm.client import get_llm
from app.llm.prompts import EXTRACT_SYSTEM, EXTRACT_USER
from app.schemas import CVData
from app.scoring.skills import categorize_flat


def _coerce_json(raw: str) -> dict:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("El modelo no devolvió JSON.")
    return json.loads(text[start : end + 1])


def _normalize(payload: dict) -> dict:
    if isinstance(payload.get("habilidades"), list):
        payload["habilidades"] = categorize_flat(payload["habilidades"]).model_dump()
    if "skills" in payload and "habilidades" not in payload:
        payload["habilidades"] = categorize_flat(payload.get("skills") or []).model_dump()
    payload.pop("layout", None)
    info = payload.get("personalInfo")
    if isinstance(info, dict):
        info["foto"] = ""
    return payload


def extract_cv(raw_text: str) -> CVData:
    clipped = raw_text[: settings.max_chars]
    llm = get_llm(json_mode=True)
    messages = [
        SystemMessage(content=EXTRACT_SYSTEM),
        HumanMessage(content=EXTRACT_USER.format(cv_text=clipped)),
    ]
    last_error: Exception | None = None
    for _ in range(2):
        try:
            response = llm.invoke(messages)
            payload = _normalize(_coerce_json(str(response.content)))
            return CVData.model_validate(payload)
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            last_error = exc
            messages.append(
                HumanMessage(
                    content="El JSON anterior no era válido. Devuelve ÚNICAMENTE el objeto JSON del schema, sin texto extra."
                )
            )
    raise HTTPException(
        status_code=502,
        detail=f"El modelo no devolvió un CV estructurado válido ({last_error}). Prueba con qwen2.5:7b o llama3.1:8b.",
    )
