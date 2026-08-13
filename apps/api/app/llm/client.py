from langchain_ollama import ChatOllama

from app.config import settings


def get_llm(*, json_mode: bool = True) -> ChatOllama:
    kwargs: dict = {
        "model": settings.ollama_model,
        "base_url": settings.ollama_base_url,
        "temperature": 0.1,
        "num_ctx": 8192,
    }
    if json_mode:
        kwargs["format"] = "json"
    return ChatOllama(**kwargs)
