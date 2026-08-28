"""Unit tests for conversation memory formatting and context pruning."""
from app.services.memory_service import MemoryService


def test_format_empty_history():
    mem = MemoryService()
    assert mem.format_history_for_gemini([]) == []
    assert mem.format_history_for_gemini(None) == []


def test_format_valid_history():
    mem = MemoryService()
    raw = [
        {"role": "user", "content": "What is Python?"},
        {"role": "assistant", "content": "Python is a programming language."},
        {"role": "user", "content": "Tell me more."},
    ]
    formatted = mem.format_history_for_gemini(raw)
    assert len(formatted) == 3
    assert formatted[0]["role"] == "user"
    assert formatted[0]["parts"] == ["What is Python?"]
    assert formatted[1]["role"] == "model"
    assert formatted[1]["parts"] == ["Python is a programming language."]
    assert formatted[2]["role"] == "user"
    assert formatted[2]["parts"] == ["Tell me more."]


def test_prune_by_max_turns():
    mem = MemoryService(max_turns=2)
    raw = [
        {"role": "user", "content": "Turn 1"},
        {"role": "model", "content": "Reply 1"},
        {"role": "user", "content": "Turn 2"},
        {"role": "model", "content": "Reply 2"},
    ]
    formatted = mem.format_history_for_gemini(raw, max_turns=2)
    # The last 2 turns are user (Turn 2) and model (Reply 2)
    assert len(formatted) == 2
    assert formatted[0]["parts"] == ["Turn 2"]
    assert formatted[1]["parts"] == ["Reply 2"]


def test_coalesce_consecutive_same_role_messages():
    mem = MemoryService()
    raw = [
        {"role": "user", "content": "Part 1"},
        {"role": "user", "content": "Part 2"},
        {"role": "model", "content": "Bot reply"},
    ]
    formatted = mem.format_history_for_gemini(raw)
    assert len(formatted) == 2
    assert "Part 1" in formatted[0]["parts"][0]
    assert "Part 2" in formatted[0]["parts"][0]
    assert formatted[1]["role"] == "model"
