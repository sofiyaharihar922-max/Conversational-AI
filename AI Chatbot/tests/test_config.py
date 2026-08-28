"""Unit tests for configuration loading."""
from app.config import Config, DevelopmentConfig, ProductionConfig, TestingConfig, get_config


def test_config_defaults():
    config = Config()
    assert config.GEMINI_MODEL is not None
    assert isinstance(config.GEMINI_FALLBACK_MODELS, list)
    assert len(config.GEMINI_FALLBACK_MODELS) > 0
    assert 0.0 <= config.GEMINI_TEMPERATURE <= 2.0
    assert config.GEMINI_MAX_OUTPUT_TOKENS > 0


def test_environment_configs():
    dev = DevelopmentConfig()
    assert dev.DEBUG is True
    assert dev.TESTING is False

    prod = ProductionConfig()
    assert prod.DEBUG is False
    assert prod.TESTING is False

    test = TestingConfig()
    assert test.TESTING is True
    assert test.DEBUG is False


def test_get_config():
    cfg = get_config()
    assert issubclass(cfg, Config)
