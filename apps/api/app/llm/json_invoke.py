from __future__ import annotations

import json
import re

from langchain_core.messages import BaseMessage, HumanMessage
from langchain_ollama import ChatOllama

from app.config import settings


def get_json_llm() -> ChatOllama:
    return ChatOllama(
        model=settings.ollama_model,
        base_url=settings.ollama_base_url,
        temperature=settings.ollama_temperature,
        num_ctx=8192,
        format="json",
    )


def parse_json_content(raw: object) -> dict:
    text = raw if isinstance(raw, str) else str(raw)
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("El modelo no devolvió JSON.")
    data = json.loads(text[start : end + 1])
    if not isinstance(data, dict):
        raise ValueError("El JSON no es un objeto.")
    return data


def invoke_json(messages: list[BaseMessage]) -> dict:
    llm = get_json_llm()
    last_error: Exception | None = None
    pending = list(messages)
    for _ in range(2):
        try:
            response = llm.invoke(pending)
            return parse_json_content(response.content)
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            pending.append(
                HumanMessage(
                    content="La respuesta no era un objeto JSON válido. Devuelve únicamente el JSON pedido, sin markdown."
                )
            )
    raise ValueError(f"JSON inválido tras reintentos: {last_error}")
