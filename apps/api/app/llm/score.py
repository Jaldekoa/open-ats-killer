from __future__ import annotations

import re

from fastapi import HTTPException
from langchain_core.messages import HumanMessage, SystemMessage

from app.llm.json_invoke import invoke_json
from app.llm.load_prompts import load_prompt
from app.schemas import (
    AnalysisStats,
    CVData,
    FormatSignals,
    LLMScoreResult,
    ScoreBreakdown,
)


def score_cv(
    cv: CVData,
    signals: FormatSignals,
    stats: AnalysisStats,
) -> LLMScoreResult:
    prompt = load_prompt("score")
    messages = [
        SystemMessage(content=prompt.system),
        HumanMessage(
            content=prompt.user.format(
                nombre=(cv.personalInfo.nombre or "").strip().split()[0] or "tú",
                cv_json=cv.model_dump_json(indent=2),
                signals_json=signals.model_dump_json(indent=2),
                words=stats.words,
                pages=stats.pages,
                density=stats.keyword_density,
            )
        ),
    ]
    try:
        payload = invoke_json(messages)
        result = LLMScoreResult.model_validate(payload)
        result.summary = _fix_greeting(result.summary, cv)
        return result
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"El modelo no devolvió una nota estructurada ({exc}).",
        ) from exc


_GREETING = re.compile(r"^Hola\s+[^\s,]+", re.UNICODE)


def _fix_greeting(summary: str, cv: CVData) -> str:
    first = (cv.personalInfo.nombre or "").strip().split()[0]
    if not first or not summary:
        return summary
    return _GREETING.sub(f"Hola {first}", summary, count=1)


def to_breakdown(result: LLMScoreResult) -> ScoreBreakdown:
    return ScoreBreakdown(
        overall=result.overall,
        keywords=result.keywords,
        format=result.format,
        experience=result.experience,
        stack=result.stack,
        label=result.label,
        summary=result.summary,
    )
