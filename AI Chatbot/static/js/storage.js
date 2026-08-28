/**
 * Storage Service Module.
 * Manages localStorage persistence for multi-chat sessions, messages, and user settings.
 */

const StorageService = (() => {
  const SESSIONS_KEY = 'gemini_chat_sessions_v2';
  const ACTIVE_SESSION_KEY = 'gemini_active_session_id';
  const SETTINGS_KEY = 'gemini_user_settings_v2';

  // ── Session Management ─────────────────────────────────────────────

  function getAllSessions() {
    try {
      const data = localStorage.getItem(SESSIONS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error reading sessions from localStorage:', e);
      return [];
    }
  }

  function saveAllSessions(sessions) {
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
    } catch (e) {
      console.error('Error saving sessions to localStorage:', e);
    }
  }

  function getActiveSessionId() {
    return localStorage.getItem(ACTIVE_SESSION_KEY) || null;
  }

  function setActiveSessionId(id) {
    if (id) {
      localStorage.setItem(ACTIVE_SESSION_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  }

  function getSession(sessionId) {
    const sessions = getAllSessions();
    return sessions.find(s => s.id === sessionId) || null;
  }

  function createNewSession(customTitle = null) {
    const id = 'chat_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newSession = {
      id,
      title: customTitle || 'New Conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };

    const sessions = getAllSessions();
    sessions.unshift(newSession);
    saveAllSessions(sessions);
    setActiveSessionId(id);
    return newSession;
  }

  function saveMessageToSession(sessionId, message) {
    const sessions = getAllSessions();
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;

    session.messages.push({
      role: message.role,
      content: message.content,
      timestamp: message.timestamp || new Date().toISOString(),
      intent: message.intent || null,
      modelUsed: message.modelUsed || null,
      latencyMs: message.latencyMs || null,
      tokens: message.tokens || null,
      isError: !!message.isError,
    });

    session.updatedAt = new Date().toISOString();

    // Auto-generate a title from the first user prompt if still default
    if (session.messages.length > 0 && (session.title === 'New Conversation' || session.title === 'New Chat')) {
      const firstUserMsg = session.messages.find(m => m.role === 'user');
      if (firstUserMsg && firstUserMsg.content) {
        let cleanTitle = firstUserMsg.content.trim().slice(0, 36);
        if (firstUserMsg.content.length > 36) cleanTitle += '…';
        session.title = cleanTitle;
      }
    }

    saveAllSessions(sessions);
  }

  function getSessionStats(sessionId) {
    const session = getSession(sessionId);
    if (!session || !session.messages) {
      return {
        messageCount: 0,
        totalTokens: 0,
        promptTokens: 0,
        responseTokens: 0,
        lastIntent: 'General',
        lastLatency: null,
      };
    }

    let totalTokens = 0;
    let promptTokens = 0;
    let responseTokens = 0;
    let lastIntent = 'General';
    let lastLatency = null;

    session.messages.forEach(msg => {
      if (msg.intent) lastIntent = msg.intent;
      if (msg.latencyMs) lastLatency = msg.latencyMs;
      if (msg.tokens) {
        promptTokens += msg.tokens.prompt_tokens || 0;
        responseTokens += msg.tokens.response_tokens || 0;
        totalTokens += msg.tokens.total_tokens || 0;
      } else if (msg.content) {
        // Approximate token heuristic if not returned
        const est = Math.max(1, Math.round(msg.content.length / 4));
        if (msg.role === 'user') promptTokens += est;
        else responseTokens += est;
        totalTokens += est;
      }
    });

    return {
      messageCount: session.messages.length,
      totalTokens,
      promptTokens,
      responseTokens,
      lastIntent,
      lastLatency,
    };
  }

  function deleteSession(sessionId) {
    let sessions = getAllSessions();
    sessions = sessions.filter(s => s.id !== sessionId);
    saveAllSessions(sessions);

    if (getActiveSessionId() === sessionId) {
      if (sessions.length > 0) {
        setActiveSessionId(sessions[0].id);
      } else {
        setActiveSessionId(null);
      }
    }
  }

  function clearAllSessions() {
    localStorage.removeItem(SESSIONS_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  }

  // ── User Settings Persistence ──────────────────────────────────────

  const DEFAULT_SETTINGS = {
    model: 'gemini-3.5-flash',
    temperature: 0.7,
    maxTokens: 2048,
    systemInstruction: '',
    customApiKey: '',
    soundEnabled: false,
  };

  function getSettings() {
    try {
      const data = localStorage.getItem(SETTINGS_KEY);
      if (!data) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
    } catch (e) {
      console.error('Error loading settings:', e);
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(newSettings) {
    try {
      const current = getSettings();
      const merged = { ...current, ...newSettings };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    } catch (e) {
      console.error('Error saving settings:', e);
      return getSettings();
    }
  }

  return {
    getAllSessions,
    getActiveSessionId,
    setActiveSessionId,
    getSession,
    createNewSession,
    saveMessageToSession,
    getSessionStats,
    deleteSession,
    clearAllSessions,
    getSettings,
    saveSettings,
  };
})();

// Export globally
window.StorageService = StorageService;

