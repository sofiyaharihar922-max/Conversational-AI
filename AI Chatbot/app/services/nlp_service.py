"""
Natural Language Processing and Intent Detection Service.
Classifies user messages and generates specialized prompt enrichments.
"""

import re
from typing import Dict, List, Optional
from app.models.chat_models import IntentType


class NLPService:
    """Provides intent detection, prompt engineering, and query preprocessing."""

    # Intent classification patterns
    PATTERNS: Dict[IntentType, List[re.Pattern]] = {
        IntentType.GREETING: [
            re.compile(r"^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening)|howdy)\b", re.IGNORECASE),
            re.compile(r"^(who\s+are\s+you|what\s+can\s+you\s+do|introduce\s+yourself)\b", re.IGNORECASE),
        ],
        IntentType.CODING: [
            re.compile(r"\b(python|javascript|typescript|c\+\+|rust|java|html|css|sql|fastapi|flask|react|vue|node|docker|kubernetes)\b", re.IGNORECASE),
            re.compile(r"\b(function|def\s+\w+|class\s+\w+|const\s+\w+|import\s+\w+|syntax|algorithm|api|endpoint|regex|lambda)\b", re.IGNORECASE),
            re.compile(r"\b(write\s+(a\s+)?(code|script|program|function|class|query|component|app|backend|frontend))\b", re.IGNORECASE),
            re.compile(r"\b(refactor|optimize\s+code|code\s+review)\b", re.IGNORECASE),
        ],
        IntentType.TROUBLESHOOTING: [
            re.compile(r"\b(error|exception|traceback|failed|crash|bug|fix\s+this|why\s+is\s+this\s+broken|debug|undefined|nullpointer|status\s+500)\b", re.IGNORECASE),
            re.compile(r"\b(issue\s+with|doesn't\s+work|not\s+working|throws|cannot\s+find)\b", re.IGNORECASE),
        ],
        IntentType.SUMMARIZATION: [
            re.compile(r"\b(summarize|summary|tldr|tl;dr|key\s+points|bullet\s+points|briefly\s+explain|give\s+me\s+a\s+recap|in\s+short)\b", re.IGNORECASE),
        ],
        IntentType.EXPLANATION: [
            re.compile(r"\b(explain|how\s+does|why\s+does|what\s+is|difference\s+between|how\s+to|teach\s+me|concept\s+of|walk\s+me\s+through)\b", re.IGNORECASE),
        ],
        IntentType.CREATIVE: [
            re.compile(r"\b(draft|write\s+(an?\s+)?(email|story|poem|essay|article|post|newsletter|cover\s+letter|script|speech))\b", re.IGNORECASE),
            re.compile(r"\b(brainstorm|creative|generate\s+ideas|pitch|slogan|copywriting)\b", re.IGNORECASE),
        ],
    }

    # Intent-specific system instructions
    INTENT_SYSTEM_PROMPTS: Dict[IntentType, str] = {
        IntentType.CODING: (
            "You are an expert software engineer and architect. Provide clean, secure, modular, and idiomatic code. "
            "Always wrap code in properly labeled markdown code blocks (e.g. ```python). Add concise explanations and edge-case notes."
        ),
        IntentType.TROUBLESHOOTING: (
            "You are a technical diagnostic specialist. Identify the root cause of the error or issue clearly, "
            "explain why it happened, and provide the exact corrected code or command to resolve it step-by-step."
        ),
        IntentType.EXPLANATION: (
            "You are a clear, engaging educator. Explain complex concepts using intuitive analogies, structured headings, "
            "and concise bullet points before diving into technical depth."
        ),
        IntentType.SUMMARIZATION: (
            "You are an executive summarizer. Condense the information into key takeaways, structured bullet points, "
            "and core conclusions with maximum signal-to-noise ratio."
        ),
        IntentType.CREATIVE: (
            "You are a master creative writer and communications strategist. Write with engaging tone, strong voice, "
            "and polished formatting tailored to the requested context."
        ),
        IntentType.GREETING: (
            "You are Gemini AI, a helpful, intelligent, and friendly AI assistant powered by Google's Gemini model. "
            "Welcome the user warmly and invite them to ask any coding, analysis, or creative questions."
        ),
        IntentType.GENERAL: (
            "You are Gemini AI, an intelligent, versatile assistant. Provide accurate, structured, markdown-formatted, "
            "and directly actionable answers."
        ),
    }

    @classmethod
    def detect_intent(cls, message: str) -> IntentType:
        """
        Classify the intent of a user message.
        """
        if not message or not message.strip():
            return IntentType.GENERAL

        text = message.strip()

        # Check explicit regex patterns by priority
        for intent in [
            IntentType.GREETING,
            IntentType.TROUBLESHOOTING,
            IntentType.CODING,
            IntentType.SUMMARIZATION,
            IntentType.EXPLANATION,
            IntentType.CREATIVE,
        ]:
            patterns = cls.PATTERNS.get(intent, [])
            for pat in patterns:
                if pat.search(text):
                    return intent

        return IntentType.GENERAL

    @classmethod
    def get_system_prompt(cls, intent: IntentType, custom_instruction: Optional[str] = None) -> str:
        """
        Construct a tailored system prompt combining intent guidance and custom instructions.
        """
        base_intent_prompt = cls.INTENT_SYSTEM_PROMPTS.get(intent, cls.INTENT_SYSTEM_PROMPTS[IntentType.GENERAL])
        
        parts = [base_intent_prompt]
        if custom_instruction and custom_instruction.strip():
            parts.append(f"Additional User Directive: {custom_instruction.strip()}")
            
        return "\n\n".join(parts)

    @classmethod
    def estimate_tokens(cls, text: str) -> int:
        """
        Estimate token count using standard ~4 chars/token heuristic.
        """
        if not text:
            return 0
        return max(1, int(len(text) / 3.8))


nlp_service = NLPService()
