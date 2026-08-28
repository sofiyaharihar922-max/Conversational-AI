"""Integration tests for Flask application routes and API endpoints."""
import pytest
from app import create_app
from app.config import TestingConfig


@pytest.fixture
def client():
    app = create_app(TestingConfig)
    with app.test_client() as client:
        yield client


def test_index_route(client):
    response = client.get("/")
    assert response.status_code == 200
    assert b"<!DOCTYPE html>" in response.data or b"Gemini" in response.data


def test_api_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "healthy"
    assert "default_model" in data
    assert "api_key_configured" in data


def test_api_models_endpoint(client):
    response = client.get("/api/models")
    assert response.status_code == 200
    data = response.get_json()
    assert "supported_models" in data
    assert "fallback_chain" in data


def test_api_config_endpoint(client):
    response = client.get("/api/config")
    assert response.status_code == 200
    data = response.get_json()
    assert "temperature" in data
    assert "max_output_tokens" in data


def test_api_intents_endpoint(client):
    response = client.get("/api/intents")
    assert response.status_code == 200
    data = response.get_json()
    assert len(data.get("intents", [])) > 0


def test_api_clear_endpoint(client):
    response = client.post("/api/clear")
    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "success"


def test_api_chat_empty_message(client):
    response = client.post("/api/chat", json={"message": ""})
    assert response.status_code == 400
    data = response.get_json()
    assert data["status"] == "error"
    assert "Validation failed" in data["error"]


def test_api_chat_invalid_payload(client):
    response = client.post("/api/chat", data="not json", content_type="text/plain")
    assert response.status_code == 400


def test_legacy_chat_endpoint(client):
    response = client.post("/chat", json={"message": ""})
    assert response.status_code == 400
