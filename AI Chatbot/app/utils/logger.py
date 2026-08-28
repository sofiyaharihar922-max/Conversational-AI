"""
Structured logging module for Gemini AI Chatbot.
"""

import logging
import sys


def setup_logger(name: str = "gemini_chatbot", level: int = logging.INFO) -> logging.Logger:
    """Configure and return an application logger."""
    logger = logging.getLogger(name)
    if not logger.handlers:
        logger.setLevel(level)
        handler = logging.StreamHandler(sys.stdout)
        handler.setLevel(level)
        formatter = logging.Formatter(
            fmt="[%(asctime)s] [%(levelname)s] [%(name)s] %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)
        logger.propagate = False
    return logger


def get_logger(name: str = "gemini_chatbot") -> logging.Logger:
    """Retrieve logger instance."""
    return logging.getLogger(name)
