from app.config import model_is_available, model_tag_matches, rewrite_ollama_url, settings
from app.llm.client import bind_model, current_model, reset_model


def test_tag_exact_and_latest():
    assert model_tag_matches("qwen2.5:7b", "qwen2.5:7b")
    assert model_tag_matches("llama3.1", "llama3.1:latest")
    assert model_tag_matches("llama3.1:latest", "llama3.1")
    assert not model_tag_matches("qwen2.5:7b", "qwen2.5:32b")
    assert not model_tag_matches("qwen2.5", "qwen2.5:7b")


def test_model_is_available():
    names = ["qwen2.5:7b", "llama3.1:latest"]
    assert model_is_available("qwen2.5:7b", names)
    assert model_is_available("llama3.1", names)
    assert not model_is_available("mistral:7b", names)


def test_rewrite_localhost_only_in_docker():
    local = "http://127.0.0.1:11434"
    assert rewrite_ollama_url(local, docker=False) == local
    assert rewrite_ollama_url(local, docker=True) == "http://host.docker.internal:11434"
    assert rewrite_ollama_url("http://localhost:11434", docker=True) == "http://host.docker.internal:11434"
    assert rewrite_ollama_url("http://ollama:11434", docker=True) == "http://ollama:11434"


def test_bind_model_overrides_settings():
    token = bind_model("mistral:7b")
    try:
        assert current_model() == "mistral:7b"
    finally:
        reset_model(token)
    assert current_model() == settings.ollama_model
