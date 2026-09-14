from contextvars import ContextVar, Token

from langchain_ollama import ChatOllama

from app.config import settings

_active_model: ContextVar[str | None] = ContextVar("active_model", default=None)


def current_model() -> str:
    override = (_active_model.get() or "").strip()
    return override or settings.ollama_model


def bind_model(name: str | None) -> Token[str | None]:
    value = (name or "").strip() or None
    return _active_model.set(value)


def reset_model(token: Token[str | None]) -> None:
    _active_model.reset(token)


def get_llm() -> ChatOllama:
    return ChatOllama(
        model=current_model(),
        base_url=settings.ollama_url,
        temperature=settings.ollama_temperature,
        num_ctx=settings.ollama_num_ctx,
        client_kwargs={"timeout": 600.0},
    )


def get_structured_llm(schema):
    """ChatOllama + JSON schema. The model must fill `schema`."""
    return get_llm().with_structured_output(schema)
