from __future__ import annotations

import json
import logging
import re

from langchain_core.messages import BaseMessage, HumanMessage
from langchain_ollama import ChatOllama

from app.config import settings
from app.llm.client import current_model

log = logging.getLogger("ats-killer")

_FENCE_HEAD = re.compile(r"^```(?:json)?\s*", re.IGNORECASE)
_FENCE_TAIL = re.compile(r"\s*```$")
_TRAILING_COMMA = re.compile(r",(\s*[}\]])")


def get_json_llm() -> ChatOllama:
    return ChatOllama(
        model=current_model(),
        base_url=settings.ollama_url,
        temperature=settings.ollama_temperature,
        num_ctx=settings.ollama_num_ctx,
        format="json",
        client_kwargs={"timeout": 600.0},
    )


def _normalize_content(raw: object) -> str:
    if raw is None:
        return ""
    if isinstance(raw, str):
        return raw
    if isinstance(raw, list):
        parts: list[str] = []
        for item in raw:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("text"):
                parts.append(str(item["text"]))
            else:
                parts.append(str(item))
        return "".join(parts)
    return str(raw)


def _close_truncated_json(snippet: str) -> str:
    in_str = False
    escape = False
    stack: list[str] = []
    for ch in snippet:
        if in_str:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "{":
            stack.append("}")
        elif ch == "[":
            stack.append("]")
        elif ch in "}]" and stack:
            stack.pop()
    if in_str:
        snippet += '"'
    snippet = _TRAILING_COMMA.sub(r"\1", snippet)
    while stack:
        snippet += stack.pop()
    return snippet


def parse_json_content(raw: object) -> dict:
    text = _normalize_content(raw).strip()
    text = _FENCE_HEAD.sub("", text)
    text = _FENCE_TAIL.sub("", text).strip()
    start = text.find("{")
    if start == -1:
        raise ValueError("El modelo no devolvió JSON.")
    snippet = _TRAILING_COMMA.sub(r"\1", text[start:])
    candidates = [snippet]
    end = snippet.rfind("}")
    if end != -1:
        candidates.append(snippet[: end + 1])
    candidates.append(_close_truncated_json(snippet))

    last_error: Exception | None = None
    for candidate in candidates:
        try:
            data = json.loads(candidate)
        except json.JSONDecodeError as exc:
            last_error = exc
            continue
        if isinstance(data, dict):
            return data
        last_error = ValueError("El JSON no es un objeto.")
    raise ValueError(f"El modelo no devolvió JSON. ({last_error})")


def invoke_json(messages: list[BaseMessage]) -> dict:
    llm = get_json_llm()
    last_error: Exception | None = None
    extra = HumanMessage(
        content=(
            "Responde SOLO un objeto JSON válido, sin markdown ni texto extra. "
            "Si el informe es largo, limita improvements a 5 objetos."
        )
    )
    for attempt in range(3):
        pending = list(messages) if attempt == 0 else [*messages, extra]
        response = None
        try:
            response = llm.invoke(pending)
            return parse_json_content(response.content)
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            preview = _normalize_content(getattr(response, "content", None))[:800]
            log.warning("JSON attempt %s failed: %s | preview=%r", attempt + 1, exc, preview)
    raise ValueError(f"JSON inválido tras reintentos: {last_error}")
