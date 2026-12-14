from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "MediScan AI Backend"
    app_version: str = "0.1.0"
    internal_api_key: str = "change-me-to-a-strong-random-secret"
    cors_origins: str = "http://localhost:3000"
    upload_dir: str = str(Path(__file__).resolve().parent.parent / "storage" / "uploads")
    ocr_backend: str = "ocria-nano"
    enable_ocr_auto_pull: bool = True
    max_file_size_mb: int = 10
    database_url: str = f"sqlite:///{(Path(__file__).resolve().parent.parent / 'storage' / 'medico_consult.db').as_posix()}"
    encryption_key: str = ""
    turn_rate_limit_per_minute: int = 20
    ai_provider: str = "groq-gemini-elevenlabs"
    # Groq (STT)
    groq_api_key: str = ""
    groq_stt_model: str = "whisper-large-v3-turbo"
    # Google Gemini (Chat + Report JSON)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    # ElevenLabs (TTS)
    elevenlabs_api_key: str = ""
    elevenlabs_model_id: str = "eleven_multilingual_v2"
    elevenlabs_voice_gp: str = "pNInz6obpgDQGcFmaJgB"
    elevenlabs_voice_pediatrician: str = "EXAVITQu4vr4xnSDxMaL"
    elevenlabs_voice_dermatologist: str = "21m00Tcm4TlvDq8ikWAM"
    # Optional OpenAI fallback
    openai_api_key: str = ""
    llm_model: str = "gpt-4o-mini"
    stt_model: str = "whisper-1"
    tts_model: str = "tts-1"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def max_file_size_bytes(self) -> int:
        return self.max_file_size_mb * 1024 * 1024

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
