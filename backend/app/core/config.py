import os
import secrets
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=True, env_file=".env", extra="ignore")

    PROJECT_NAME: str = "AyuSetu — One Patient. One Connected Medical History."
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120  # 2 hours
    EMERGENCY_SESSION_DURATION_MINUTES: int = 30  # Default 30 min break-glass session
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "sqlite:///./medivault.db"
    )
    
    # Storage
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", "./data/storage")
    SUPABASE_URL: str | None = None
    SUPABASE_SERVICE_ROLE_KEY: str | None = None
    SUPABASE_STORAGE_BUCKET: str = "medical-records"
    MAX_UPLOAD_SIZE_BYTES: int = 15 * 1024 * 1024  # 15 MB
    ALLOWED_EXTENSIONS: List[str] = ["pdf", "png", "jpg", "jpeg", "txt", "dcm"]
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "https://ayusetu-theta.vercel.app",
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    @model_validator(mode="after")
    def validate_deployment_secrets(self):
        if not self.SECRET_KEY:
            if self.ENVIRONMENT.lower() in {"production", "prod"}:
                raise ValueError("SECRET_KEY must be set to a stable, random value in production")
            self.SECRET_KEY = secrets.token_urlsafe(48)
        if bool(self.SUPABASE_URL) != bool(self.SUPABASE_SERVICE_ROLE_KEY):
            raise ValueError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured together")
        return self


settings = Settings()
