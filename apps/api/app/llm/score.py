from __future__ import annotations

import json
import logging
import re

from langchain_core.messages import HumanMessage, SystemMessage

from app.llm.client import get_llm
from app.llm.prompts import SCORE_SYSTEM, SCORE_USER
from app.schemas import AnalysisStats, CVData, FormatSignals, Improvement, ScoreBreakdown

log = logging.getLogger(__name__)

ALLOWED_SEV = {"alta", "media", "baja"}


def _coerce_json(raw: str) -> dict:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("no json")
    return json.loads(text[start : end + 1])


def llm_improvements(
    cv: CVData,
    score: ScoreBreakdown,
    signals: FormatSignals,
    stats: AnalysisStats,
    seniority: str,
) -> tuple[list[Improvement], str, str]:
    llm = get_llm(json_mode=True)
    messages = [
        SystemMessage(content=SCORE_SYSTEM),
        HumanMessage(
            content=SCORE_USER.format(
                cv_json=cv.model_dump_json(indent=2),
                signals_json=signals.model_dump_json(indent=2),
                seniority=seniority,
                overall=score.overall,
                label=score.label,
                keywords=score.keywords,
                format=score.format,
                experience=score.experience,
                stack=score.stack,
                words=stats.words,
                pages=stats.pages,
                density=stats.keyword_density,
            )
        ),
    ]
    try:
        response = llm.invoke(messages)
        payload = _coerce_json(str(response.content))
    except Exception as exc:  # noqa: BLE001
        log.warning("LLM scoring failed, using heuristics only: %s", exc)
        return [], seniority, ""

    new_seniority = str(payload.get("seniority") or seniority).strip() or seniority
    summary = str(payload.get("summary") or "").strip()
    items: list[Improvement] = []
    for raw in payload.get("improvements") or []:
        if not isinstance(raw, dict):
            continue
        title = str(raw.get("title") or "").strip()
        if not title:
            continue
        sev = str(raw.get("severity") or "media")
        if sev in {"high", "alta"}:
            sev = "alta"
        elif sev in {"low", "baja"}:
            sev = "baja"
        elif sev not in ALLOWED_SEV:
            sev = "media"
        bullets = [str(x).strip() for x in (raw.get("items") or []) if str(x).strip()]
        items.append(Improvement(severity=sev, title=title, items=bullets[:4]))  # type: ignore[arg-type]
    return items[:6], new_seniority, summary
