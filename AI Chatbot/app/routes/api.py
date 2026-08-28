"""
REST API Blueprint for Gemini AI Chatbot.
Provides endpoints for chat messaging, health status, model listings, and system diagnostics.
"""

from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify, request


from app.models.chat_models import IntentType
from app.services.gemini_service import gemini_service
from app.utils.logger import get_logger
from app.utils.validators import validate_chat_request

api_bp = Blueprint("api", __name__)
logger = get_logger("api_routes")


@api_bp.get("/health")
def health():
    """
    Health check endpoint.
    Returns status of the server and Gemini API configuration.
    """
    api_key_configured = gemini_service.is_configured()
    cfg = current_app.config

    return jsonify({
        "status": "healthy",
        "api_key_configured": api_key_configured,
        "default_model": cfg.get("GEMINI_MODEL"),
        "fallback_models": cfg.get("GEMINI_FALLBACK_MODELS", []),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }), 200


@api_bp.get("/models")
def list_models():
    """
    Returns available Gemini models and fallback configurations.
    """
    return jsonify({
        "status": "success",
        "default_model": current_app.config.get("GEMINI_MODEL"),
        "supported_models": gemini_service.SUPPORTED_MODELS,
        "fallback_chain": gemini_service.get_model_chain(),
    }), 200


@api_bp.get("/config")
def get_client_config():
    """
    Returns safe client-side runtime defaults.
    """
    cfg = current_app.config
    return jsonify({
        "status": "success",
        "default_model": cfg.get("GEMINI_MODEL"),
        "temperature": cfg.get("GEMINI_TEMPERATURE"),
        "max_output_tokens": cfg.get("GEMINI_MAX_OUTPUT_TOKENS"),
        "top_p": cfg.get("GEMINI_TOP_P"),
        "top_k": cfg.get("GEMINI_TOP_K"),
        "api_key_configured": gemini_service.is_configured(),
    }), 200


@api_bp.get("/intents")
def list_intents():
    """
    Returns supported conversational intent categories.
    """
    intents = [
        {"id": intent.value, "name": intent.name.replace("_", " ").title()}
        for intent in IntentType
    ]
    return jsonify({"status": "success", "intents": intents}), 200


@api_bp.post("/clear")
def clear_context():
    """
    Reset or clear active conversational context.
    """
    return jsonify({
        "status": "success",
        "message": "Conversation context cleared successfully.",
    }), 200


@api_bp.post("/chat")
def chat():
    """
    Process incoming chat message with multi-turn memory, NLP intent detection,
    and fallback-resilient Gemini generation.
    """
    payload = request.get_json(silent=True)
    chat_request, validation_errors = validate_chat_request(payload)

    if validation_errors:
        logger.warning(f"Chat request validation failed: {validation_errors}")
        return jsonify({
            "status": "error",
            "error": "Validation failed: " + "; ".join(validation_errors),
            "errors": validation_errors,
        }), 400

    custom_key = request.headers.get("X-Gemini-API-Key")

    try:
        response = gemini_service.generate_reply(
            message=chat_request.message,
            history=chat_request.history,
            model_name=chat_request.model,
            temperature=chat_request.temperature,
            max_output_tokens=chat_request.max_tokens,
            system_instruction=chat_request.system_instruction,
            api_key=custom_key,
        )

        status_code = 200 if response.status in ("success", "offline") else 500
        return jsonify(response.to_dict()), status_code

    except Exception as exc:
        logger.exception(f"Unexpected error in /api/chat handler: {exc}")
        return jsonify({
            "status": "error",
            "error": f"Internal server error: {str(exc)}",
        }), 500
