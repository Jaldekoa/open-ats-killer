from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from pydantic_settings import BaseSettings, SettingsConfigDict

_API_DIR = Path(__file__).resolve().parents[1]


def _repo_root() -> Path:
    """apps/api/app/config.py → repo root. In Docker the layout is /app/app/config.py."""
    api_dir = _API_DIR
    if api_dir.name == "api":
        return api_dir.parent.parent
    return api_dir


def _env_files() -> tuple[Path, ...]:
    files: list[Path] = []
    for path in (_API_DIR / ".env", _repo_root() / ".env"):
        if path.is_file() and path not in files:
            files.append(path)
    return tuple(files)


def in_docker() -> bool:
    return Path("/.dockerenv").exists()


def rewrite_ollama_url(url: str, docker: bool | None = None) -> str:
    """Inside Compose, localhost is the container — point at the host's Ollama."""
    raw = (url or "").strip().rstrip("/")
    if docker is None:
        docker = in_docker()
    if not docker or not raw:
        return raw
    parts = urlsplit(raw)
    host = (parts.hostname or "").lower()
    if host not in {"127.0.0.1", "localhost"}:
        return raw
    port = parts.port
    netloc = f"host.docker.internal:{port}" if port else "host.docker.internal"
    return urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment)).rstrip("/")


def normalize_model_tag(tag: str) -> str:
    t = (tag or "").strip()
    if t.endswith(":latest"):
        return t[: -len(":latest")]
    return t


def model_tag_matches(requested: str, available: str) -> bool:
    req, av = (requested or "").strip(), (available or "").strip()
    if not req or not av:
        return False
    return req == av or normalize_model_tag(req) == normalize_model_tag(av)


def model_is_available(requested: str, names: list[str]) -> bool:
    return any(model_tag_matches(requested, n) for n in names)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_env_files() or None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen2.5:7b"
    # 0 = más estable. 1 aumenta la aleatoriedad; no lo uses si quieres la misma nota.
    ollama_temperature: float = 0.0
    # 8192 se queda corto: el prompt de la nota + 8 mejoras trunca el JSON.
    ollama_num_ctx: int = 16384
    max_upload_mb: int = 5
    cors_origins: str = "http://localhost:4321,http://127.0.0.1:4321"
    max_chars: int = 14000

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def ollama_url(self) -> str:
        return rewrite_ollama_url(self.ollama_base_url)


settings = Settings()
