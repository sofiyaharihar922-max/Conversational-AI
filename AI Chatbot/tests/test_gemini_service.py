"""Unit tests for Gemini service and error categorization."""
from app.config import TestingConfig
from app.services.gemini_service import GeminiService


def test_model_chain_construction():
    svc = GeminiService(config=TestingConfig())
    chain = svc.get_model_chain("gemini-3.5-flash")
    assert chain[0] == "gemini-3.5-flash"
    assert "gemini-2.5-flash" in chain
    assert "gemini-2.0-flash" in chain
    assert "gemini-1.5-flash" in chain


def test_error_categorization_invalid_key():
    svc = GeminiService(config=TestingConfig())
    category, msg = svc._categorize_error(Exception("API_KEY_INVALID: API key not valid"))
    assert category == "API_KEY_INVALID"
    assert "API Key appears to be invalid" in msg


def test_error_categorization_quota():
    svc = GeminiService(config=TestingConfig())
    category, msg = svc._categorize_error(Exception("ResourceExhausted: Quota exceeded for model"))
    assert category == "QUOTA_EXCEEDED"
    assert "rate limit or quota limit reached" in msg


def test_offline_fallback_generation():
    svc = GeminiService(config=TestingConfig())
    resp = svc.generate_reply(message="Hello Gemini", api_key="")
    assert resp.status in ("offline", "success", "error")
    assert "Gemini" in resp.response
