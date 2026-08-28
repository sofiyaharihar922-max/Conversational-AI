/**
 * API Service Client Module.
 * Communicates with Flask backend API endpoints (/api/chat, /api/health, /api/models, /api/config).
 */

const ApiService = (() => {
  const API_BASE = '/api';

  /**
   * Fetch application health and API key status.
   */
  async function getHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`, { method: 'GET' });
      if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn('API getHealth error:', err);
      return { status: 'offline', api_key_configured: false };
    }
  }

  /**
   * Fetch available models and fallback chains.
   */
  async function getModels() {
    try {
      const res = await fetch(`${API_BASE}/models`, { method: 'GET' });
      if (!res.ok) throw new Error(`Fetch models failed: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn('API getModels error:', err);
      return { supported_models: ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'] };
    }
  }

  /**
   * Fetch runtime client configuration.
   */
  async function getConfig() {
    try {
      const res = await fetch(`${API_BASE}/config`, { method: 'GET' });
      if (!res.ok) throw new Error(`Fetch config failed: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn('API getConfig error:', err);
      return { default_model: 'gemini-3.5-flash', temperature: 0.7 };
    }
  }

  /**
   * Send a chat message with multi-turn history and optional generation settings.
   */
  async function sendMessage({
    message,
    history = [],
    model = null,
    temperature = null,
    maxTokens = null,
    systemInstruction = null,
    apiKey = null,
  }) {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) {
      headers['X-Gemini-API-Key'] = apiKey;
    }

    const payload = {
      message: message.trim(),
      history,
    };

    if (model) payload.model = model;
    if (temperature !== null && !isNaN(temperature)) payload.temperature = parseFloat(temperature);
    if (maxTokens !== null && !isNaN(maxTokens)) payload.max_tokens = parseInt(maxTokens, 10);
    if (systemInstruction) payload.system_instruction = systemInstruction.trim();

    const response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
      throw new Error(errorMsg);
    }

    return data;
  }

  return {
    getHealth,
    getModels,
    getConfig,
    sendMessage,
  };
})();

// Export globally
window.ApiService = ApiService;
