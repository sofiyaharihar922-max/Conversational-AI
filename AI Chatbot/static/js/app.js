/**
 * Main Client Application Coordinator.
 * Connects 3-column UI, Telemetry, Voice Speech Recognition, File Attachments,
 * LocalStorage multi-session persistence, and REST API communication.
 */

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Initialize UI Elements
  UIService.init();

  // 2. DOM Bindings
  const form = document.getElementById('chatForm');
  const input = document.getElementById('userInput');
  const sendBtn = document.getElementById('sendBtn');
  const newChatBtn = document.getElementById('newChatBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const exportChatBtn = document.getElementById('exportChatBtn');
  const settingsBtn = document.getElementById('settingsBtn');
  const helpBtn = document.getElementById('helpBtn');
  const menuToggleBtn = document.getElementById('menuToggleBtn');
  const rightPanelToggleBtn = document.getElementById('rightPanelToggleBtn');
  const closeRightPanelBtn = document.getElementById('closeRightPanelBtn');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const rightPanelOverlay = document.getElementById('rightPanelOverlay');
  const suggestionsContainer = document.getElementById('suggestionsContainer');
  const historySearchInput = document.getElementById('historySearchInput');

  // Input Tools (Voice & Attachment)
  const voiceMicBtn = document.getElementById('voiceMicBtn');
  const attachFileBtn = document.getElementById('attachFileBtn');
  const fileAttachmentInput = document.getElementById('fileAttachmentInput');
  const attachmentChip = document.getElementById('attachmentChip');
  const attachmentFilename = document.getElementById('attachmentFilename');
  const attachmentRemoveBtn = document.getElementById('attachmentRemoveBtn');

  // Telemetry Quick Controls
  const quickSettingTemp = document.getElementById('quickSettingTemp');
  const quickTempVal = document.getElementById('quickTempVal');
  const quickPersonaSelect = document.getElementById('quickPersonaSelect');

  // Modals & Settings Form
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsForm = document.getElementById('settingsForm');
  const helpModal = document.getElementById('helpModal');
  const closeHelpBtn = document.getElementById('closeHelpBtn');

  const modelSelect = document.getElementById('settingModel');
  const tempRange = document.getElementById('settingTemp');
  const tempValDisplay = document.getElementById('tempValueDisplay');
  const maxTokensInput = document.getElementById('settingMaxTokens');
  const systemPromptInput = document.getElementById('settingSystemPrompt');
  const apiKeyInput = document.getElementById('settingApiKey');
  const resetSettingsBtn = document.getElementById('resetSettingsBtn');
  const clearAllDataBtn = document.getElementById('clearAllDataBtn');

  let isProcessing = false;
  let attachedFile = null; // { name, content }

  // Persona Prompts Map
  const PERSONA_PROMPTS = {
    general: '',
    coding: 'You are an expert software engineer and systems architect. Provide clean, secure, modular code wrapped in labeled markdown blocks with concise explanations and edge cases.',
    troubleshooting: 'You are a technical diagnostic specialist. Identify root causes of errors, explain why they occurred, and provide exact corrected code step-by-step.',
    explanation: 'You are an intuitive educator. Break complex concepts into clear analogies, structured headings, and concise steps before technical depth.',
    creative: 'You are an executive communications strategist. Write with engaging tone, clear structure, and polished formatting.',
    concise: 'Provide answers in ultra-concise, high-signal bullet points only with zero conversational filler.',
  };

  // 3. Load Application State & Backend Info
  await initializeAppState();

  async function initializeAppState() {
    // Check backend health & config
    const health = await ApiService.getHealth();
    const isApiKeyConfigured = health.api_key_configured;

    const userSettings = StorageService.getSettings();
    const activeModel = userSettings.model || health.default_model || 'gemini-3.5-flash';

    // Sync settings form inputs
    populateSettingsForm(userSettings);

    // Ensure at least one active session exists
    let activeId = StorageService.getActiveSessionId();
    let session = activeId ? StorageService.getSession(activeId) : null;

    if (!session) {
      const sessions = StorageService.getAllSessions();
      if (sessions.length > 0) {
        activeId = sessions[0].id;
        StorageService.setActiveSessionId(activeId);
        session = sessions[0];
      } else {
        session = StorageService.createNewSession();
        activeId = session.id;
      }
    }

    refreshRecentChatsList();
    loadSessionToChat(session);
    refreshTelemetry(session, activeModel, isApiKeyConfigured);
  }

  function populateSettingsForm(settings) {
    if (modelSelect) modelSelect.value = settings.model || 'gemini-3.5-flash';
    if (tempRange) {
      tempRange.value = settings.temperature !== undefined ? settings.temperature : 0.7;
      if (tempValDisplay) tempValDisplay.textContent = tempRange.value;
    }
    if (quickSettingTemp) {
      quickSettingTemp.value = settings.temperature !== undefined ? settings.temperature : 0.7;
      if (quickTempVal) quickTempVal.textContent = quickSettingTemp.value;
    }
    if (maxTokensInput) maxTokensInput.value = settings.maxTokens || 2048;
    if (systemPromptInput) systemPromptInput.value = settings.systemInstruction || '';
    if (apiKeyInput) apiKeyInput.value = settings.customApiKey || '';
  }

  function refreshRecentChatsList(filterQuery = '') {
    let sessions = StorageService.getAllSessions();
    const activeId = StorageService.getActiveSessionId();

    if (filterQuery.trim()) {
      const q = filterQuery.toLowerCase();
      sessions = sessions.filter(s => s.title.toLowerCase().includes(q));
    }

    UIService.renderRecentChats(
      sessions,
      activeId,
      (selectedId) => switchChatSession(selectedId),
      (deletedId) => deleteChatSession(deletedId)
    );
  }

  function refreshTelemetry(session, modelName = null, isApiKeyConfigured = true) {
    const activeId = session ? session.id : StorageService.getActiveSessionId();
    const stats = StorageService.getSessionStats(activeId);
    const settings = StorageService.getSettings();

    UIService.updateTelemetry({
      model: modelName || settings.model || 'gemini-3.5-flash',
      latencyMs: stats.lastLatency,
      messageCount: stats.messageCount,
      totalTokens: stats.totalTokens,
      promptTokens: stats.promptTokens,
      responseTokens: stats.responseTokens,
      intent: stats.lastIntent,
      isApiKeyConfigured,
    });
  }

  function loadSessionToChat(session) {
    const chatBox = document.getElementById('chatBox');
    if (!chatBox) return;

    chatBox.innerHTML = '';

    if (!session || !session.messages || session.messages.length === 0) {
      UIService.setWelcomeHeroVisible(true);
      UIService.setSessionTitle('New Conversation');
    } else {
      UIService.setWelcomeHeroVisible(false);
      UIService.setSessionTitle(session.title);
      session.messages.forEach(msg => {
        UIService.appendMessage({
          text: msg.content,
          role: msg.role === 'user' ? 'user' : 'bot',
          timestamp: msg.timestamp,
          intent: msg.intent,
          latencyMs: msg.latencyMs,
          tokens: msg.tokens,
          isError: msg.isError,
        });
      });
    }

    autoResizeTextarea(input);
    input.focus();
  }

  function switchChatSession(sessionId) {
    StorageService.setActiveSessionId(sessionId);
    const session = StorageService.getSession(sessionId);
    refreshRecentChatsList();
    loadSessionToChat(session);
    refreshTelemetry(session);
    UIService.toggleLeftSidebar(false);
  }

  function deleteChatSession(sessionId) {
    StorageService.deleteSession(sessionId);
    const activeId = StorageService.getActiveSessionId();
    let nextSession = activeId ? StorageService.getSession(activeId) : null;

    if (!nextSession) {
      nextSession = StorageService.createNewSession();
    }

    refreshRecentChatsList();
    loadSessionToChat(nextSession);
    refreshTelemetry(nextSession);
    UIService.showToast('Conversation deleted', 'info');
  }

  function handleNewChat() {
    const newSession = StorageService.createNewSession();
    refreshRecentChatsList();
    loadSessionToChat(newSession);
    refreshTelemetry(newSession);
    UIService.toggleLeftSidebar(false);
    clearAttachedFile();
    UIService.showToast('Started new conversation', 'success');
  }

  function handleExportChat() {
    const activeId = StorageService.getActiveSessionId();
    const session = StorageService.getSession(activeId);
    if (!session || !session.messages || session.messages.length === 0) {
      UIService.showToast('No messages to export in this conversation', 'info');
      return;
    }

    let markdown = `# ${session.title}\n\n*Exported on ${new Date().toLocaleString()}*\n\n---\n\n`;
    session.messages.forEach(m => {
      const sender = m.role === 'user' ? '### 👤 User' : '### 🤖 Gemini AI';
      markdown += `${sender} (${UIService.formatTime(m.timestamp)})\n\n${m.content}\n\n---\n\n`;
    });

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'chat'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    UIService.showToast('Conversation exported as Markdown file', 'success');
  }

  // ── File Attachment Handling ───────────────────────────────────────

  function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Check size limit (max 2MB for text files)
    if (file.size > 2 * 1024 * 1024) {
      UIService.showToast('File is too large. Max size is 2MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      attachedFile = {
        name: file.name,
        content: e.target.result,
      };
      if (attachmentChip && attachmentFilename) {
        attachmentFilename.textContent = file.name;
        attachmentChip.style.display = 'flex';
      }
      UIService.showToast(`Attached ${file.name}`, 'success', 2000);
      input.focus();
    };
    reader.onerror = () => {
      UIService.showToast('Failed to read file', 'error');
    };
    reader.readAsText(file);
  }

  function clearAttachedFile() {
    attachedFile = null;
    if (fileAttachmentInput) fileAttachmentInput.value = '';
    if (attachmentChip) attachmentChip.style.display = 'none';
  }

  // ── Sending Message ────────────────────────────────────────────────

  async function handleSendMessage(overrideText = null) {
    let rawMessage = overrideText || input.value;
    let message = rawMessage ? rawMessage.trim() : '';

    if ((!message && !attachedFile) || isProcessing) return;

    // If a file is attached, embed it cleanly in prompt context
    if (attachedFile) {
      message = `[Attached File: ${attachedFile.name}]\n\`\`\`\n${attachedFile.content}\n\`\`\`\n\n${message || 'Please analyze the attached file above.'}`;
      clearAttachedFile();
    }

    isProcessing = true;
    setInputState(false);
    input.value = '';
    autoResizeTextarea(input);

    // Hide welcome hero card
    UIService.setWelcomeHeroVisible(false);

    // Active session
    let activeId = StorageService.getActiveSessionId();
    if (!activeId) {
      const session = StorageService.createNewSession();
      activeId = session.id;
    }

    // 1. Show user message in UI and persist to storage
    const userMsgObj = {
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    };
    UIService.appendMessage({
      text: message,
      role: 'user',
      timestamp: userMsgObj.timestamp,
    });
    StorageService.saveMessageToSession(activeId, userMsgObj);
    refreshRecentChatsList();

    // Update title in header
    const currentSession = StorageService.getSession(activeId);
    if (currentSession) UIService.setSessionTitle(currentSession.title);

    // 2. Show Typing Indicator
    UIService.showTypingIndicator();

    // 3. Prepare payload with user settings and history
    const settings = StorageService.getSettings();
    
    // Check persona instruction override
    const selectedPersona = quickPersonaSelect ? quickPersonaSelect.value : 'general';
    const personaInstruction = PERSONA_PROMPTS[selectedPersona] || '';
    const finalSystemInstruction = [settings.systemInstruction, personaInstruction].filter(Boolean).join('\n\n');

    // Convert session history for API (excluding the current user message just added)
    const historyPayload = (currentSession.messages || [])
      .slice(0, -1)
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const result = await ApiService.sendMessage({
        message,
        history: historyPayload,
        model: settings.model,
        temperature: settings.temperature,
        maxTokens: settings.maxTokens,
        systemInstruction: finalSystemInstruction,
        apiKey: settings.customApiKey,
      });

      UIService.removeTypingIndicator();

      const botReply = result.response || 'No response received from model.';
      const botMsgObj = {
        role: 'model',
        content: botReply,
        timestamp: new Date().toISOString(),
        intent: result.intent,
        modelUsed: result.model_used,
        latencyMs: result.latency_ms,
        tokens: result.tokens,
        isError: result.status === 'error',
      };

      UIService.appendMessage({
        text: botReply,
        role: 'bot',
        timestamp: botMsgObj.timestamp,
        intent: result.intent,
        latencyMs: result.latency_ms,
        tokens: result.tokens,
        isError: result.status === 'error',
      });

      StorageService.saveMessageToSession(activeId, botMsgObj);
      refreshRecentChatsList();
      refreshTelemetry(StorageService.getSession(activeId), result.model_used);

    } catch (error) {
      UIService.removeTypingIndicator();
      const errorText = `⚠️ ${error.message || 'An error occurred while connecting to the server.'}`;
      
      const errorMsgObj = {
        role: 'model',
        content: errorText,
        timestamp: new Date().toISOString(),
        isError: true,
      };

      UIService.appendMessage({
        text: errorText,
        role: 'bot',
        timestamp: errorMsgObj.timestamp,
        isError: true,
      });

      StorageService.saveMessageToSession(activeId, errorMsgObj);
      UIService.showToast('Request failed. Check settings or console.', 'error');
    } finally {
      isProcessing = false;
      setInputState(true);
      input.focus();
    }
  }

  function setInputState(enabled) {
    input.disabled = !enabled;
    sendBtn.disabled = !enabled;
  }

  function autoResizeTextarea(textarea) {
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 160) + 'px';
  }

  // ── Event Listeners ────────────────────────────────────────────────

  // Form submit
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSendMessage();
  });

  // Textarea auto-resize and Enter key handling
  input.addEventListener('input', () => autoResizeTextarea(input));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  // History search filter
  if (historySearchInput) {
    historySearchInput.addEventListener('input', (e) => {
      refreshRecentChatsList(e.target.value);
    });
  }

  // Suggestion Cards click
  if (suggestionsContainer) {
    suggestionsContainer.addEventListener('click', (e) => {
      const card = e.target.closest('.suggestion-card') || e.target.closest('.hero-suggestion-card');
      if (card) {
        const prompt = card.getAttribute('data-prompt');
        handleSendMessage(prompt);
      }
    });
  }

  // Navigation & Top Bar Actions
  const navChatTab = document.getElementById('navChatTab');
  if (navChatTab) {
    navChatTab.addEventListener('click', () => {
      UIService.toggleLeftSidebar(false);
      input.focus();
    });
  }

  if (newChatBtn) newChatBtn.addEventListener('click', handleNewChat);
  if (clearChatBtn) clearChatBtn.addEventListener('click', handleNewChat);
  if (exportChatBtn) exportChatBtn.addEventListener('click', handleExportChat);

  // File Attachment triggers
  if (attachFileBtn && fileAttachmentInput) {
    attachFileBtn.addEventListener('click', () => fileAttachmentInput.click());
    fileAttachmentInput.addEventListener('change', handleFileSelect);
  }
  if (attachmentRemoveBtn) {
    attachmentRemoveBtn.addEventListener('click', clearAttachedFile);
  }

  // Voice Microphone trigger
  if (voiceMicBtn) {
    voiceMicBtn.addEventListener('click', () => UIService.toggleVoiceInput());
  }

  // Sidebars & Drawers Toggles
  if (menuToggleBtn) {
    menuToggleBtn.addEventListener('click', () => UIService.toggleLeftSidebar());
  }
  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', () => UIService.toggleLeftSidebar(false));
  }
  if (rightPanelToggleBtn) {
    rightPanelToggleBtn.addEventListener('click', () => UIService.toggleRightSidebar());
  }
  if (closeRightPanelBtn) {
    closeRightPanelBtn.addEventListener('click', () => UIService.toggleRightSidebar(true));
  }
  if (rightPanelOverlay) {
    rightPanelOverlay.addEventListener('click', () => UIService.toggleRightSidebar(true));
  }

  // Quick Telemetry Parameter Sliders
  if (quickSettingTemp && quickTempVal) {
    quickSettingTemp.addEventListener('input', () => {
      quickTempVal.textContent = quickSettingTemp.value;
      StorageService.saveSettings({ temperature: parseFloat(quickSettingTemp.value) });
      if (tempRange) tempRange.value = quickSettingTemp.value;
      if (tempValDisplay) tempValDisplay.textContent = quickSettingTemp.value;
    });
  }

  if (quickPersonaSelect) {
    quickPersonaSelect.addEventListener('change', () => {
      UIService.showToast(`Active persona: ${quickPersonaSelect.options[quickPersonaSelect.selectedIndex].text}`, 'info', 2000);
    });
  }

  // Settings Modal Handlers
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      populateSettingsForm(StorageService.getSettings());
      UIService.openModal(settingsModal);
    });
  }
  if (closeSettingsBtn) {
    closeSettingsBtn.addEventListener('click', () => UIService.closeModal(settingsModal));
  }
  if (tempRange && tempValDisplay) {
    tempRange.addEventListener('input', () => {
      tempValDisplay.textContent = tempRange.value;
      if (quickSettingTemp) quickSettingTemp.value = tempRange.value;
      if (quickTempVal) quickTempVal.textContent = tempRange.value;
    });
  }
  if (settingsForm) {
    settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const updated = {
        model: modelSelect.value,
        temperature: parseFloat(tempRange.value),
        maxTokens: parseInt(maxTokensInput.value, 10),
        systemInstruction: systemPromptInput.value,
        customApiKey: apiKeyInput.value.trim(),
      };
      StorageService.saveSettings(updated);
      UIService.closeModal(settingsModal);
      refreshTelemetry(StorageService.getSession(StorageService.getActiveSessionId()), updated.model);
      UIService.showToast('Settings saved successfully!', 'success');
    });
  }
  if (resetSettingsBtn) {
    resetSettingsBtn.addEventListener('click', () => {
      localStorage.removeItem('gemini_user_settings_v2');
      const defaults = StorageService.getSettings();
      populateSettingsForm(defaults);
      refreshTelemetry(StorageService.getSession(StorageService.getActiveSessionId()), defaults.model);
      UIService.showToast('Reset settings to default', 'info');
    });
  }
  if (clearAllDataBtn) {
    clearAllDataBtn.addEventListener('click', () => {
      if (confirm('Are you sure you want to delete all chat history and local data?')) {
        StorageService.clearAllSessions();
        handleNewChat();
        UIService.closeModal(settingsModal);
        UIService.showToast('All local data wiped', 'info');
      }
    });
  }

  // Help Modal Handlers
  if (helpBtn) {
    helpBtn.addEventListener('click', () => UIService.openModal(helpModal));
  }
  if (closeHelpBtn) {
    closeHelpBtn.addEventListener('click', () => UIService.closeModal(helpModal));
  }

  // Global Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      UIService.closeModal(settingsModal);
      UIService.closeModal(helpModal);
      UIService.toggleLeftSidebar(false);
      if (window.innerWidth <= 1280) UIService.toggleRightSidebar(true);
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      handleNewChat();
    }
  });
});
