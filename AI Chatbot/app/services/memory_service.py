"""
Conversation Memory and Context Management Service.
Handles multi-turn history conversion, context window pruning, and token budgeting.
"""

from typing import Any, Dict, List, Optional
from app.services.nlp_service import NLPService


class MemoryService:
    """Manages chat history formatting, validation, and context window limits."""

    def __init__(self, max_turns: int = 20, max_tokens: int = 32000):
        self.max_turns = max_turns
        self.max_tokens = max_tokens

    def format_history_for_gemini(
        self,
        raw_history: Optional[List[Dict[str, Any]]],
        max_turns: Optional[int] = None,
        max_tokens: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """
        Convert client history into the schema expected by Google Gemini API:
        [{"role": "user", "parts": [content]}, {"role": "model", "parts": [content]}].
        Applies context pruning to ensure history fits within token limits.
        """
        if not raw_history:
            return []

        limit_turns = max_turns or self.max_turns
        limit_tokens = max_tokens or self.max_tokens

        # Filter and normalize roles
        normalized: List[Dict[str, str]] = []
        for turn in raw_history:
            if not isinstance(turn, dict):
                continue
            role = str(turn.get("role", "")).strip().lower()
            content = str(turn.get("content", "")).strip()

            if not content:
                continue

            if role in {"user", "human"}:
                gemini_role = "user"
            elif role in {"model", "assistant", "bot"}:
                gemini_role = "model"
            else:
                continue

            normalized.append({"role": gemini_role, "content": content})

        if not normalized:
            return []

        # 1. Prune by max_turns (take the most recent turns)
        if len(normalized) > limit_turns:
            normalized = normalized[-limit_turns:]

        # 2. Prune by token budget (from most recent backwards)
        pruned_turns: List[Dict[str, str]] = []
        accumulated_tokens = 0

        for turn in reversed(normalized):
            turn_tokens = NLPService.estimate_tokens(turn["content"])
            if accumulated_tokens + turn_tokens > limit_tokens and pruned_turns:
                break
            pruned_turns.insert(0, turn)
            accumulated_tokens += turn_tokens

        # 3. Clean up leading turns: Google Gemini expects chat history to start with 'user'
        while pruned_turns and pruned_turns[0]["role"] != "user":
            pruned_turns.pop(0)

        # 4. Merge consecutive messages from same role to prevent Gemini API role-order errors
        coalesced: List[Dict[str, Any]] = []
        for turn in pruned_turns:
            if coalesced and coalesced[-1]["role"] == turn["role"]:
                coalesced[-1]["parts"][0] += "\n\n" + turn["content"]
            else:
                coalesced.append({"role": turn["role"], "parts": [turn["content"]]})

        return coalesced

    def count_history_tokens(self, formatted_history: List[Dict[str, Any]]) -> int:
        """Estimate the total tokens across all parts in the formatted history."""
        total = 0
        for item in formatted_history:
            parts = item.get("parts", [])
            for p in parts:
                total += NLPService.estimate_tokens(str(p))
        return total


memory_service = MemoryService()
