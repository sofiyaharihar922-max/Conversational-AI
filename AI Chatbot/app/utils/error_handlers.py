"""
Global error handling and custom API exception classes.
"""

from typing import Any, Dict, Optional
from flask import Flask, jsonify


class APIError(Exception):
    """Custom application exception with HTTP status code and error code."""

    def __init__(
        self,
        message: str,
        status_code: int = 500,
        error_code: str = "INTERNAL_SERVER_ERROR",
        payload: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code
        self.payload = payload or {}

    def to_dict(self) -> Dict[str, Any]:
        rv = dict(self.payload)
        rv["status"] = "error"
        rv["error"] = self.message
        rv["error_code"] = self.error_code
        rv["status_code"] = self.status_code
        return rv


def register_error_handlers(app: Flask) -> None:
    """Register custom error handlers on the Flask app."""

    @app.errorhandler(APIError)
    def handle_api_error(error: APIError):
        response = jsonify(error.to_dict())
        response.status_code = error.status_code
        return response

    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({
            "status": "error",
            "error": "Bad request. Please verify the request parameters.",
            "error_code": "BAD_REQUEST",
            "status_code": 400,
        }), 400

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "status": "error",
            "error": "The requested resource was not found.",
            "error_code": "NOT_FOUND",
            "status_code": 404,
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify({
            "status": "error",
            "error": "HTTP method not allowed for this endpoint.",
            "error_code": "METHOD_NOT_ALLOWED",
            "status_code": 405,
        }), 405

    @app.errorhandler(429)
    def rate_limit_exceeded(error):
        return jsonify({
            "status": "error",
            "error": "Rate limit exceeded. Please wait a moment before sending more messages.",
            "error_code": "RATE_LIMIT_EXCEEDED",
            "status_code": 429,
        }), 429

    @app.errorhandler(500)
    def internal_server_error(error):
        return jsonify({
            "status": "error",
            "error": "An internal server error occurred.",
            "error_code": "INTERNAL_SERVER_ERROR",
            "status_code": 500,
        }), 500
