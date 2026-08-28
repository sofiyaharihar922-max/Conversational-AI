"""
Data Models and Schemas for Gemini AI Chatbot.
Provides typed definitions for chat messages, history, requests, responses, and intents.
"""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional


class IntentType(str, Enum):
    """Classified conversational intents."""
    GENERAL = "general"
    CODING = "coding"
    EXPLANATION = "explanation"
    CREATIVE = "creative"
    SUMMARIZATION = "summarization"
    TROUBLESHOOTING = "troubleshooting"
    GREETING = "greeting"
    SYSTEM_QUERY = "system_query"


@dataclass
class ChatMessage:
    """Represents a single conversational turn."""
    role: str  # "user" or "model" / "assistant"
    content: str
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    intent: Optional[str] = None
    tokens: Optional[int] = None

    def to_dict(self) -> Dict[str, Any]:
        """Serialize message to dictionary."""
        return {
            "role": self.role,
            "content": self.content,
            "timestamp": self.timestamp,
            "intent": self.intent,
            "tokens": self.tokens,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "ChatMessage":
        """Construct a ChatMessage instance from a dictionary."""
        return cls(
            role=str(data.get("role", "user")).strip().lower(),
            content=str(data.get("content", "")).strip(),
            timestamp=data.get("timestamp") or datetime.now(timezone.utc).isoformat(),
            intent=data.get("intent"),
            tokens=data.get("tokens"),
        )


@dataclass
class ChatSession:
    """Represents a multi-turn chat session with history and metadata."""
    session_id: str
    title: str = "New Chat"
    messages: List[ChatMessage] = field(default_factory=list)
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    model: str = "gemini-3.5-flash"

    def add_message(self, role: str, content: str, intent: Optional[str] = None) -> ChatMessage:
        msg = ChatMessage(role=role, content=content, intent=intent)
        self.messages.append(msg)
        self.updated_at = datetime.now(timezone.utc).isoformat()
        return msg

    def to_dict(self) -> Dict[str, Any]:
        return {
            "session_id": self.session_id,
            "title": self.title,
            "messages": [m.to_dict() for m in self.messages],
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "model": self.model,
        }


@dataclass
class ChatRequest:
    """Parsed and validated request payload for /api/chat."""
    message: str
    history: List[Dict[str, Any]] = field(default_factory=list)
    model: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    system_instruction: Optional[str] = None
    stream: bool = False


@dataclass
class ChatResponse:
    """Structured response payload returned by /api/chat."""
    response: str
    model_used: str
    intent: str
    status: str = "success"
    fallback_used: bool = False
    tokens: Optional[Dict[str, int]] = None
    latency_ms: Optional[int] = None
    error: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        result: Dict[str, Any] = {
            "status": self.status,
            "response": self.response,
            "model_used": self.model_used,
            "intent": self.intent,
            "fallback_used": self.fallback_used,
        }
        if self.tokens:
            result["tokens"] = self.tokens
        if self.latency_ms is not None:
            result["latency_ms"] = self.latency_ms
        if self.error:
            result["error"] = self.error
        return result

