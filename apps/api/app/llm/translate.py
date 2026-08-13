from __future__ import annotations

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage

from app.llm.json_invoke import invoke_json
from app.llm.load_prompts import load_prompt
from app.llm.extract import coerce_extracted
from app.schemas import CVData


def translate_cv(cv: CVData, target: str) -> CVData:
    prompt = load_prompt("translate")
    lang = "inglés" if target == "en" else "español"
    messages = [
        SystemMessage(content=prompt.system),
        HumanMessage(content=prompt.user.format(target=lang, cv_json=cv.model_dump_json(indent=2))),
    ]
    try:
        payload = coerce_extracted(invoke_json(messages))
        result = CVData.model_validate(payload)
        result.layout = cv.layout
        result.personalInfo.foto = cv.personalInfo.foto
        return result
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"No se pudo traducir el CV ({exc}).") from exc
