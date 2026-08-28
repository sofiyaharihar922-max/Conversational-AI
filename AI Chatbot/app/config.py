"""
Application Configuration Module.
Defines environment-based configuration classes and model defaults.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Config:
    """Base configuration with shared defaults."""

    SECRET_KEY = os.getenv("SECRET_KEY", "gemini-ai-chatbot-secure-default-key-2025")
    BASE_DIR = BASE_DIR

    # Gemini LLM Settings
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip()

    # Fallback model chain if the primary model fails or encounters rate limits
    GEMINI_FALLBACK_MODELS = [
        m.strip()
        for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-2.5-flash,gemini-2.0-flash,gemini-1.5-flash").split(",")
        if m.strip()
    ]

    # Generation Defaults
    try:
        GEMINI_TEMPERATURE = float(os.getenv("GEMINI_TEMPERATURE", "0.7"))
    except ValueError:
        GEMINI_TEMPERATURE = 0.7

    try:
        GEMINI_MAX_OUTPUT_TOKENS = int(os.getenv("GEMINI_MAX_OUTPUT_TOKENS", "2048"))
    except ValueError:
        GEMINI_MAX_OUTPUT_TOKENS = 2048

    try:
        GEMINI_TOP_P = float(os.getenv("GEMINI_TOP_P", "0.95"))
    except ValueError:
        GEMINI_TOP_P = 0.95

    try:
        GEMINI_TOP_K = int(os.getenv("GEMINI_TOP_K", "40"))
    except ValueError:
        GEMINI_TOP_K = 40

    # Context & Memory Limits (estimated tokens)
    MAX_HISTORY_TURNS = int(os.getenv("MAX_HISTORY_TURNS", "20"))
    MAX_CONTEXT_TOKENS = int(os.getenv("MAX_CONTEXT_TOKENS", "32000"))

    # Server Settings
    PORT = int(os.getenv("PORT", "5000"))
    HOST = os.getenv("HOST", "0.0.0.0")

    # CORS
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")


class DevelopmentConfig(Config):
    """Development environment configuration."""
    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    """Production environment configuration."""
    DEBUG = False
    TESTING = False


class TestingConfig(Config):
    """Testing environment configuration."""
    DEBUG = False
    TESTING = True
    GEMINI_API_KEY = "test_gemini_api_key"
    GEMINI_MODEL = "gemini-3.5-flash"
    GEMINI_FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"]


config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
    "default": DevelopmentConfig,
}


def get_config():
    """Retrieve active configuration based on FLASK_ENV or FLASK_DEBUG."""
    env_name = os.getenv("FLASK_ENV", "development").lower()
    return config_by_name.get(env_name, DevelopmentConfig)
