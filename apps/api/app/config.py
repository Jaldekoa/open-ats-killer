from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen2.5:7b"
    # 0 = más estable. 1 aumenta la aleatoriedad; no lo uses si quieres la misma nota.
    ollama_temperature: float = 0.0
    max_upload_mb: int = 5
    cors_origins: str = "http://localhost:4321,http://127.0.0.1:4321"
    max_chars: int = 14000

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


settings = Settings()
