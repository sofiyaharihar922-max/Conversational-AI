"""Unit tests for NLP and intent classification service."""
from app.models.chat_models import IntentType
from app.services.nlp_service import NLPService


def test_intent_detection_coding():
    msg = "Can you write a Python FastAPI endpoint for user authentication?"
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.CODING


def test_intent_detection_greeting():
    msg = "Hello! How are you today?"
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.GREETING


def test_intent_detection_troubleshooting():
    msg = "I got a TypeError: cannot read properties of undefined in javascript"
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.TROUBLESHOOTING


def test_intent_detection_explanation():
    msg = "Explain quantum computing and superposition simply"
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.EXPLANATION


def test_intent_detection_creative():
    msg = "Draft a professional project update email to the stakeholders"
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.CREATIVE


def test_intent_detection_summarization():
    msg = "Summarize the key takeaways from this text in bullet points"
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.SUMMARIZATION


def test_intent_detection_general():
    msg = "Tell me something interesting about the ocean."
    intent = NLPService.detect_intent(msg)
    assert intent == IntentType.GENERAL


def test_token_estimation():
    assert NLPService.estimate_tokens("") == 0
    assert NLPService.estimate_tokens("Hello world") > 0
    long_text = "a" * 400
    assert 90 <= NLPService.estimate_tokens(long_text) <= 120


def test_system_prompt_enrichment():
    prompt = NLPService.get_system_prompt(IntentType.CODING, custom_instruction="Use type annotations")
    assert "software engineer" in prompt.lower()
    assert "Use type annotations" in prompt
