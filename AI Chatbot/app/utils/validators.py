"""
Request validation and data sanitization utilities.
"""

from typing import Any, Dict, List, Tuple
from app.models.chat_models import ChatRequest


def sanitize_input(text: Any) -> str:
    """Sanitize and strip input text safely."""
    if text is None:
        return ""
    if not isinstance(text, str):
        text = str(text)
    return text.strip()


def validate_chat_request(payload: Any) -> Tuple[ChatRequest, List[str]]:
    """
    Validate incoming JSON payload for /api/chat.
    Returns parsed ChatRequest and a list of validation error messages.
    """
    errors: List[str] = []

    if not isinstance(payload, dict):
        return ChatRequest(message=""), ["Request body must be a valid JSON object."]

    message = sanitize_input(payload.get("message"))
    if not message:
        errors.append("Message is required and cannot be empty.")

    raw_history = payload.get("history", [])
    if not isinstance(raw_history, list):
        errors.append("History must be a list of message objects.")
        sanitized_history = []
    else:
        sanitized_history = []
        for idx, item in enumerate(raw_history):
            if not isinstance(item, dict):
                continue
            role = sanitize_input(item.get("role", "user")).lower()
            content = sanitize_input(item.get("content"))
            if role in {"user", "model", "assistant"} and content:
                # Normalize assistant -> model
                norm_role = "model" if role == "assistant" else role
                sanitized_history.append({"role": norm_role, "content": content})

    # Optional model parameter
    model = sanitize_input(payload.get("model")) or None

    # Optional temperature parameter
    temperature = payload.get("temperature")
    if temperature is not None:
        try:
            temperature = float(temperature)
            if not (0.0 <= temperature <= 2.0):
                errors.append("Temperature must be a float between 0.0 and 2.0.")
                temperature = None
        except (ValueError, TypeError):
            errors.append("Invalid temperature format.")
            temperature = None

    # Optional max_tokens parameter
    max_tokens = payload.get("max_tokens")
    if max_tokens is not None:
        try:
            max_tokens = int(max_tokens)
            if max_tokens <= 0 or max_tokens > 65536:
                errors.append("max_tokens must be an integer between 1 and 65536.")
                max_tokens = None
        except (ValueError, TypeError):
            errors.append("Invalid max_tokens format.")
            max_tokens = None

    system_instruction = sanitize_input(payload.get("system_instruction")) or None

    chat_request = ChatRequest(
        message=message,
        history=sanitized_history,
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
        system_instruction=system_instruction,
    )

    return chat_request, errors
