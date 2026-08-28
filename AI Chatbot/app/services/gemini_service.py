"""
Google Gemini LLM Service.
Handles API configuration, model invocation, fallback cascade, generation parameters,
token calculation, and comprehensive error categorization.
"""

import os
import time
import warnings
from typing import Any, Dict, List, Optional, Tuple

import google.generativeai as genai
from google.api_core import exceptions as google_exceptions

from app.config import Config
from app.models.chat_models import ChatResponse, IntentType
from app.services.memory_service import memory_service
from app.services.nlp_service import nlp_service
from app.utils.logger import get_logger

# Suppress version warning for python support
warnings.filterwarnings(
    "ignore",
    category=FutureWarning,
    module="google.api_core._python_version_support",
)

logger = get_logger("gemini_service")


class GeminiService:
    """Manages Gemini model instantiation, chat execution, and fallback strategies."""

    SUPPORTED_MODELS = [
        "gemini-3.5-flash",
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-2.5-pro",
        "gemini-1.5-pro",
    ]

    def __init__(self, config: Optional[Config] = None):
        self.config = config or Config()
        self._configured_key: Optional[str] = None

    def configure_api(self, custom_key: Optional[str] = None) -> bool:
        """
        Configure the Google GenAI SDK with the API key.
        Returns True if a key was found and configured.
        """
        api_key = (custom_key or self.config.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")).strip()
        if not api_key:
            return False

        if api_key != self._configured_key:
            genai.configure(api_key=api_key)
            self._configured_key = api_key
            logger.info("Configured Google Gemini API client successfully.")
        return True

    def is_configured(self) -> bool:
        """Check if an API key is present in environment or config."""
        api_key = (self.config.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")).strip()
        return bool(api_key)

    def get_model_chain(self, requested_model: Optional[str] = None) -> List[str]:
        """
        Build the ordered model fallback chain.
        Primary requested model -> Configured model -> Fallback models.
        """
        chain: List[str] = []

        primary = (requested_model or self.config.GEMINI_MODEL or "gemini-3.5-flash").strip()
        if primary:
            chain.append(primary)

        # Append default config fallbacks
        for fb in self.config.GEMINI_FALLBACK_MODELS:
            fb = fb.strip()
            if fb and fb not in chain:
                chain.append(fb)

        # Ensure standard reliable fallbacks exist in chain
        for fallback in ["gemini-2.0-flash", "gemini-1.5-flash"]:
            if fallback not in chain:
                chain.append(fallback)

        return chain

    def generate_reply(
        self,
        message: str,
        history: Optional[List[Dict[str, Any]]] = None,
        model_name: Optional[str] = None,
        temperature: Optional[float] = None,
        max_output_tokens: Optional[int] = None,
        system_instruction: Optional[str] = None,
        api_key: Optional[str] = None,
    ) -> ChatResponse:
        """
        Process a user message through Gemini with intent classification,
        multi-turn memory formatting, generation configuration, and automatic fallback.
        """
        # Step 1: Detect intent and construct tailored system prompt
        intent = nlp_service.detect_intent(message)
        enhanced_system_instruction = nlp_service.get_system_prompt(intent, system_instruction)

        # Step 2: Verify API Key configuration
        has_key = self.configure_api(custom_key=api_key)
        if not has_key:
            logger.warning("No Gemini API key configured. Generating offline guidance response.")
            return self._generate_offline_fallback(message, intent)

        # Step 3: Format conversation history for Gemini API
        formatted_history = memory_service.format_history_for_gemini(
            history,
            max_turns=self.config.MAX_HISTORY_TURNS,
            max_tokens=self.config.MAX_CONTEXT_TOKENS,
        )

        # Step 4: Prepare generation config
        gen_config = genai.types.GenerationConfig(
            temperature=temperature if temperature is not None else self.config.GEMINI_TEMPERATURE,
            max_output_tokens=max_output_tokens if max_output_tokens is not None else self.config.GEMINI_MAX_OUTPUT_TOKENS,
            top_p=self.config.GEMINI_TOP_P,
            top_k=self.config.GEMINI_TOP_K,
        )

        start_time = time.time()
        # Step 5: Execute generation with model fallback chain
        model_chain = self.get_model_chain(model_name)
        last_error: Optional[Exception] = None
        attempted_models: List[str] = []

        for candidate_model in model_chain:
            attempted_models.append(candidate_model)
            try:
                logger.info(f"Attempting response with model: {candidate_model}")

                model = genai.GenerativeModel(
                    model_name=candidate_model,
                    system_instruction=enhanced_system_instruction,
                    generation_config=gen_config,
                )

                if formatted_history:
                    chat_session = model.start_chat(history=formatted_history)
                    response = chat_session.send_message(message)
                else:
                    response = model.generate_content(message)

                reply_text = self._extract_response_text(response)
                if not reply_text:
                    raise ValueError("Model returned an empty text response.")

                # Calculate estimated tokens and latency
                latency_ms = int((time.time() - start_time) * 1000)
                prompt_tokens = nlp_service.estimate_tokens(message) + memory_service.count_history_tokens(formatted_history)
                response_tokens = nlp_service.estimate_tokens(reply_text)

                return ChatResponse(
                    response=reply_text,
                    model_used=candidate_model,
                    intent=intent.value,
                    fallback_used=(candidate_model != model_chain[0]),
                    latency_ms=latency_ms,
                    tokens={
                        "prompt_tokens": prompt_tokens,
                        "response_tokens": response_tokens,
                        "total_tokens": prompt_tokens + response_tokens,
                    },
                )

            except Exception as exc:
                last_error = exc
                error_category, user_friendly_msg = self._categorize_error(exc)
                logger.warning(
                    f"Model {candidate_model} failed with [{error_category}]: {exc}. "
                    f"Trying next model in fallback chain..."
                )
                continue

        # If all models in the fallback chain failed, analyze the final error
        error_category, user_friendly_msg = self._categorize_error(last_error or Exception("Unknown failure"))
        logger.error(f"All models {attempted_models} failed. Final error category: {error_category}")

        # Return a gracefully structured error response
        return ChatResponse(
            response=f"⚠️ **Unable to complete request**\n\n{user_friendly_msg}\n\n*Diagnostics: Models attempted: `{', '.join(attempted_models)}`*",
            model_used=attempted_models[0] if attempted_models else "unknown",
            intent=intent.value,
            status="error",
            fallback_used=True,
            error=str(last_error),
        )

    def _extract_response_text(self, response: Any) -> str:
        """Extract clean text from Gemini API response object safely."""
        try:
            if hasattr(response, "text") and response.text:
                return response.text.strip()
            
            if hasattr(response, "candidates") and response.candidates:
                candidate = response.candidates[0]
                if hasattr(candidate, "content") and hasattr(candidate.content, "parts"):
                    parts_text = [p.text for p in candidate.content.parts if hasattr(p, "text")]
                    return "".join(parts_text).strip()

            return ""
        except Exception as e:
            logger.warning(f"Error reading response text parts: {e}")
            return ""

    def _categorize_error(self, exc: Exception) -> Tuple[str, str]:
        """
        Map low-level API exceptions to structured error categories and user guidance.
        """
        err_str = str(exc).lower()

        if isinstance(exc, google_exceptions.InvalidArgument) or "api_key_invalid" in err_str or "api key not valid" in err_str or "invalid api_key" in err_str:
            return (
                "API_KEY_INVALID",
                "The provided Google Gemini API Key appears to be invalid or unauthenticated. "
                "Please verify your API key in `.env` or via the Settings menu."
            )

        if isinstance(exc, google_exceptions.ResourceExhausted) or "quota" in err_str or "rate limit" in err_str or "429" in err_str:
            return (
                "QUOTA_EXCEEDED",
                "Gemini API rate limit or quota limit reached. Please wait a moment before sending another request."
            )

        if isinstance(exc, google_exceptions.NotFound) or "not found" in err_str or "is not supported" in err_str:
            return (
                "MODEL_NOT_FOUND",
                "The requested Gemini model version is not currently available for this API key tier."
            )

        if "block" in err_str or "safety" in err_str or "harm" in err_str:
            return (
                "CONTENT_FILTERED",
                "The prompt or generated content was flagged by Gemini safety and content moderation policies."
            )

        if "timeout" in err_str or "timed out" in err_str or "deadline" in err_str:
            return (
                "TIMEOUT",
                "The request to Google Gemini API timed out. Please check your internet connection and try again."
            )

        return (
            "GENERIC_ERROR",
            f"An error occurred while communicating with Gemini API: {str(exc)}"
        )

    def _generate_offline_fallback(self, message: str, intent: IntentType) -> ChatResponse:
        """
        Provide helpful offline responses when no API key is configured.
        """
        advice = (
            "### 🔑 Gemini API Key Required\n\n"
            "To chat with **Gemini AI**, please configure your API key:\n\n"
            "1. Obtain a key from [Google AI Studio](https://aistudio.google.com/app/apikey).\n"
            "2. Add it to your `.env` file:\n"
            "   ```bash\n"
            "   GEMINI_API_KEY=your_gemini_api_key_here\n"
            "   ```\n"
            "3. Or click **Settings** (⚙️) in the sidebar to configure it directly in your browser session.\n\n"
            f"*Detected query intent:* `{intent.value}`"
        )
        prompt_tokens = nlp_service.estimate_tokens(message)
        advice_tokens = nlp_service.estimate_tokens(advice)
        return ChatResponse(
            response=advice,
            model_used="offline-guidance",
            intent=intent.value,
            status="offline",
            fallback_used=True,
            tokens={
                "prompt_tokens": prompt_tokens,
                "response_tokens": advice_tokens,
                "total_tokens": prompt_tokens + advice_tokens,
            },
        )


gemini_service = GeminiService()
