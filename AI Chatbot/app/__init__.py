"""
Flask Application Factory Module.
Initializes extensions, registers Blueprints, error handlers, and logging.
"""

from pathlib import Path
from typing import Optional, Type, Union

from flask import Flask
from flask_cors import CORS

from app.config import Config, DevelopmentConfig, get_config
from app.routes.api import api_bp, chat as api_chat_handler
from app.routes.views import views_bp
from app.utils.error_handlers import register_error_handlers
from app.utils.logger import setup_logger


def create_app(config_class: Optional[Union[Type[Config], str]] = None) -> Flask:
    """
    Construct, configure, and return the Flask application instance.
    """
    base_dir = Path(__file__).resolve().parent.parent

    app = Flask(
        __name__,
        template_folder=str(base_dir / "templates"),
        static_folder=str(base_dir / "static"),
    )

    # Determine configuration class
    if config_class is None:
        cfg = get_config()
    elif isinstance(config_class, str):
        from app.config import config_by_name
        cfg = config_by_name.get(config_class.lower(), DevelopmentConfig)
    else:
        cfg = config_class

    app.config.from_object(cfg)

    # Initialize Logger
    setup_logger("gemini_chatbot")

    # Initialize CORS
    CORS(
        app,
        resources={
            r"/api/*": {"origins": app.config.get("CORS_ORIGINS", "*")},
            r"/chat": {"origins": app.config.get("CORS_ORIGINS", "*")},
        },
        supports_credentials=True,
    )

    # Register Blueprints
    app.register_blueprint(views_bp)
    app.register_blueprint(api_bp, url_prefix="/api")

    # Backwards compatibility: expose /chat at root level
    app.add_url_rule("/chat", endpoint="legacy_chat", view_func=api_chat_handler, methods=["POST"])

    # Register global error handlers
    register_error_handlers(app)

    return app
