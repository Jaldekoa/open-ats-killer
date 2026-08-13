from langchain_ollama import ChatOllama

from app.config import settings


def get_llm() -> ChatOllama:
    return ChatOllama(
        model=settings.ollama_model,
        base_url=settings.ollama_base_url,
        temperature=settings.ollama_temperature,
        num_ctx=8192,
    )


def get_structured_llm(schema):
    """ChatOllama + JSON schema. The model must fill `schema`."""
    return get_llm().with_structured_output(schema)
