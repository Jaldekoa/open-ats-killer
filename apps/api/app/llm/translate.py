from __future__ import annotations

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import ValidationError

from app.llm.client import get_llm
from app.llm.extract import _coerce_json
from app.llm.prompts import TRANSLATE_SYSTEM, TRANSLATE_USER
from app.schemas import CVData


def translate_cv(cv: CVData, target: str) -> CVData:
    llm = get_llm(json_mode=True)
    lang = "English" if target == "en" else "español de España"
    messages = [
        SystemMessage(content=TRANSLATE_SYSTEM),
        HumanMessage(content=TRANSLATE_USER.format(target=lang, cv_json=cv.model_dump_json(indent=2))),
    ]
    try:
        response = llm.invoke(messages)
        payload = _coerce_json(str(response.content))
        return CVData.model_validate(payload)
    except (ValidationError, ValueError, Exception) as exc:
        raise HTTPException(status_code=502, detail=f"No se pudo traducir el CV ({exc}).") from exc
