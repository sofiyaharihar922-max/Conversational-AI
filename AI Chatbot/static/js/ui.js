/**
 * UI Service Module.
 * Manages DOM manipulation, Markdown rendering, syntax highlighting,
 * 3-column dashboard state, telemetry updates, Speech-to-Text, and Text-to-Speech.
 */

const UIService = (() => {
  let elements = {};
  let speechRecognition = null;
  let isListening = false;

  function init() {
    elements = {
      // Layout & Sidebars
      leftSidebar: document.getElementById('sidebar') || document.getElementById('leftSidebar'),
      rightSidebar: document.getElementById('rightSidebar'),
      sidebarOverlay: document.getElementById('sidebarOverlay'),
      rightPanelOverlay: document.getElementById('rightPanelOverlay'),
      menuToggleBtn: document.getElementById('menuToggleBtn'),
      rightPanelToggleBtn: document.getElementById('rightPanelToggleBtn'),
      closeRightPanelBtn: document.getElementById('closeRightPanelBtn'),
      
      // Main Chat Area
      chatViewport: document.getElementById('chatViewport'),
      chatBox: document.getElementById('chatBox'),
      welcomeHeroCard: document.getElementById('welcomeHeroCard'),
      suggestionsContainer: document.getElementById('suggestionsContainer'),
      userInput: document.getElementById('userInput'),
      sendBtn: document.getElementById('sendBtn'),
      modelBadgeText: document.getElementById('modelBadgeText'),
      apiKeyStatusBadge: document.getElementById('apiKeyStatusBadge'),
      sessionDisplayTitle: document.getElementById('sessionDisplayTitle'),
      recentChatsList: document.getElementById('recentChatsList'),
      chatsCountBadge: document.getElementById('chatsCountBadge'),
      
      // Input Tools (Voice & Attachment)
      voiceMicBtn: document.getElementById('voiceMicBtn'),
      attachFileBtn: document.getElementById('attachFileBtn'),
      fileAttachmentInput: document.getElementById('fileAttachmentInput'),
      attachmentChip: document.getElementById('attachmentChip'),
      attachmentFilename: document.getElementById('attachmentFilename'),
      attachmentRemoveBtn: document.getElementById('attachmentRemoveBtn'),
      
      // Telemetry Dashboard
      telemetryModelName: document.getElementById('telemetryModelName'),
      telemetryLatencyVal: document.getElementById('telemetryLatencyVal'),
      statMessageCount: document.getElementById('statMessageCount'),
      statTotalTokens: document.getElementById('statTotalTokens'),
      statDetectedIntent: document.getElementById('statDetectedIntent'),
      statPromptTokens: document.getElementById('statPromptTokens'),
      statResponseTokens: document.getElementById('statResponseTokens'),
      contextMeterPct: document.getElementById('contextMeterPct'),
      contextMeterFill: document.getElementById('contextMeterFill'),
      quickSettingTemp: document.getElementById('quickSettingTemp'),
      quickTempVal: document.getElementById('quickTempVal'),
      quickPersonaSelect: document.getElementById('quickPersonaSelect'),
      healthApiDot: document.getElementById('healthApiDot'),
      healthApiText: document.getElementById('healthApiText'),

      // Modals & Toasts
      settingsModal: document.getElementById('settingsModal'),
      helpModal: document.getElementById('helpModal'),
      toastContainer: document.getElementById('toastContainer'),
    };

    configureMarked();
    initSpeechRecognition();
  }

  function configureMarked() {
    if (window.marked) {
      window.marked.setOptions({
        gfm: true,
        breaks: true,
        headerIds: false,
        mangle: false,
      });
    }
  }

  function formatTime(isoString = null) {
    const d = isoString ? new Date(isoString) : new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function scrollToBottom() {
    if (!elements.chatViewport) return;
    requestAnimationFrame(() => {
      elements.chatViewport.scrollTo({ top: elements.chatViewport.scrollHeight, behavior: 'smooth' });
    });
  }

  // ── Toast Notifications ────────────────────────────────────────────

  function showToast(message, type = 'info', duration = 3000) {
    if (!elements.toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast-item toast-${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    } else if (type === 'error') {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
    } else {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
    }

    toast.innerHTML = `
      <span class="toast-icon">${iconSvg}</span>
      <span class="toast-msg">${escapeHtml(message)}</span>
    `;

    elements.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-fade-out');
      toast.addEventListener('transitionend', () => toast.remove());
    }, duration);
  }

  // ── Text to Speech (Audio playback) ────────────────────────────────

  function speakText(text) {
    if (!('speechSynthesis' in window)) {
      showToast('Text-to-speech not supported in this browser', 'info');
      return;
    }
    window.speechSynthesis.cancel();
    // Clean markdown symbols for cleaner speech
    const cleanText = text.replace(/[#*`_~[\]()]/g, ' ').replace(/```[\s\S]*?```/g, 'Code block omitted.');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
    showToast('Speaking response aloud…', 'info', 2000);
  }

  // ── Speech to Text (Microphone Voice Input) ─────────────────────────

  function initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    speechRecognition = new SpeechRecognition();
    speechRecognition.continuous = false;
    speechRecognition.interimResults = false;
    speechRecognition.lang = 'en-US';

    speechRecognition.onstart = () => {
      isListening = true;
      if (elements.voiceMicBtn) elements.voiceMicBtn.classList.add('listening');
      showToast('Listening... Speak now', 'info', 2500);
    };

    speechRecognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (elements.userInput) {
        elements.userInput.value = (elements.userInput.value ? elements.userInput.value + ' ' : '') + transcript;
        elements.userInput.focus();
      }
    };

    speechRecognition.onerror = (event) => {
      console.warn('Speech recognition error:', event.error);
      stopListening();
      if (event.error === 'not-allowed') {
        showToast('Microphone access denied', 'error');
      }
    };

    speechRecognition.onend = () => {
      stopListening();
    };
  }

  function toggleVoiceInput() {
    if (!speechRecognition) {
      showToast('Speech recognition not supported in this browser (use Chrome or Edge)', 'error');
      return;
    }

    if (isListening) {
      speechRecognition.stop();
      stopListening();
    } else {
      try {
        speechRecognition.start();
      } catch (e) {
        console.warn(e);
      }
    }
  }

  function stopListening() {
    isListening = false;
    if (elements.voiceMicBtn) elements.voiceMicBtn.classList.remove('listening');
  }

  // ── Copy Button Factory ────────────────────────────────────────────

  function createCopyButton(textToCopy, className = 'msg-action-btn') {
    const btn = document.createElement('button');
    btn.className = className;
    btn.title = 'Copy to clipboard';
    btn.type = 'button';
    btn.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
      </svg>
      <span>Copy</span>
    `;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(textToCopy).then(() => {
        const label = btn.querySelector('span');
        if (label) label.textContent = 'Copied!';
        showToast('Copied to clipboard!', 'success', 2000);
        setTimeout(() => {
          if (label) label.textContent = className === 'code-copy-btn' ? 'Copy code' : 'Copy';
        }, 2000);
      }).catch(() => {
        showToast('Failed to copy text', 'error');
      });
    });
    return btn;
  }

  // ── Code Block Enhancement ─────────────────────────────────────────

  function enhanceCodeBlocks(container) {
    container.querySelectorAll('pre').forEach(pre => {
      if (pre.closest('.code-block-wrapper')) return;

      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';

      const header = document.createElement('div');
      header.className = 'code-header';

      const codeEl = pre.querySelector('code');
      let lang = 'code';
      if (codeEl) {
        const langClass = Array.from(codeEl.classList).find(c => c.startsWith('language-'));
        if (langClass) lang = langClass.replace('language-', '');
      }

      const langLabel = document.createElement('span');
      langLabel.className = 'code-lang';
      langLabel.textContent = lang;

      const codeText = codeEl ? codeEl.innerText : pre.innerText;
      const copyBtn = createCopyButton(codeText, 'code-copy-btn');
      const span = copyBtn.querySelector('span');
      if (span) span.textContent = 'Copy code';

      header.appendChild(langLabel);
      header.appendChild(copyBtn);

      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    });
  }

  // ── Message Rendering ──────────────────────────────────────────────

  function appendMessage({ text, role = 'bot', timestamp = null, intent = null, latencyMs = null, tokens = null, isError = false }) {
    if (!elements.chatBox) return;

    // Hide welcome hero on message
    setWelcomeHeroVisible(false);

    const isUser = role === 'user';
    const row = document.createElement('div');
    row.className = `message-row ${isUser ? 'user' : 'bot'}`;

    // Avatar
    const avatar = document.createElement('div');
    avatar.className = `msg-avatar ${isUser ? 'user-avatar' : 'bot-avatar'}`;
    if (isUser) {
      avatar.textContent = 'You';
    } else {
      avatar.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/></svg>`;
    }

    // Content container
    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'message-content';

    // Bubble
    const bubble = document.createElement('div');
    bubble.className = `message-bubble${isError ? ' error-bubble' : ''}`;

    if (isUser) {
      bubble.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
    } else if (isError) {
      bubble.innerHTML = `<p>${escapeHtml(text)}</p>`;
    } else {
      if (window.marked) {
        bubble.innerHTML = window.marked.parse(text);
        enhanceCodeBlocks(bubble);
      } else {
        bubble.textContent = text;
      }
    }

    // Meta row (time, intent badge, latency, speaker, copy button)
    const meta = document.createElement('div');
    meta.className = 'message-meta';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'message-time';
    timeSpan.textContent = formatTime(timestamp);
    meta.appendChild(timeSpan);

    if (!isUser && intent && intent !== 'general') {
      const intentPill = document.createElement('span');
      intentPill.className = 'intent-pill';
      intentPill.textContent = intent;
      meta.appendChild(intentPill);
    }

    if (!isUser && latencyMs) {
      const latencyPill = document.createElement('span');
      latencyPill.className = 'latency-pill';
      latencyPill.textContent = `${latencyMs}ms`;
      meta.appendChild(latencyPill);
    }

    if (!isUser && !isError) {
      // Speaker Read Aloud Button
      const speakBtn = document.createElement('button');
      speakBtn.className = 'msg-action-btn';
      speakBtn.title = 'Read aloud';
      speakBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
        </svg>
      `;
      speakBtn.addEventListener('click', () => speakText(text));
      meta.appendChild(speakBtn);

      // Copy Button
      const copyBtn = createCopyButton(text, 'msg-action-btn');
      meta.appendChild(copyBtn);
    }

    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(meta);
    row.appendChild(avatar);
    row.appendChild(contentWrapper);
    elements.chatBox.appendChild(row);

    // Apply syntax highlighting
    if (window.hljs && !isUser && !isError) {
      bubble.querySelectorAll('pre code').forEach(el => window.hljs.highlightElement(el));
    }

    scrollToBottom();
    return row;
  }

  // ── Typing Indicator ───────────────────────────────────────────────

  function showTypingIndicator() {
    if (!elements.chatBox) return null;

    const row = document.createElement('div');
    row.className = 'message-row bot';
    row.id = 'typingIndicator';

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar bot-avatar';
    avatar.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/></svg>`;

    const content = document.createElement('div');
    content.className = 'message-content';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble typing-indicator';
    bubble.innerHTML = `
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
    `;

    content.appendChild(bubble);
    row.appendChild(avatar);
    row.appendChild(content);
    elements.chatBox.appendChild(row);
    scrollToBottom();
    return row;
  }

  function removeTypingIndicator() {
    const el = document.getElementById('typingIndicator');
    if (el) el.remove();
  }

  // ── Welcome Hero Card Visibility ───────────────────────────────────

  function setWelcomeHeroVisible(visible) {
    if (elements.welcomeHeroCard) {
      elements.welcomeHeroCard.style.display = visible ? 'flex' : 'none';
    }
  }

  // ── Recent Chats List Rendering ────────────────────────────────────

  function renderRecentChats(sessions, activeId, onSelect, onDelete) {
    if (!elements.recentChatsList) return;

    elements.recentChatsList.innerHTML = '';
    if (elements.chatsCountBadge) {
      elements.chatsCountBadge.textContent = sessions ? sessions.length : 0;
    }

    if (!sessions || sessions.length === 0) {
      elements.recentChatsList.innerHTML = `
        <div class="history-empty-state">
          <p>No conversations yet</p>
        </div>
      `;
      return;
    }

    sessions.forEach(session => {
      const item = document.createElement('div');
      item.className = `recent-chat-item-wrapper ${session.id === activeId ? 'active' : ''}`;

      const btn = document.createElement('button');
      btn.className = 'recent-chat-item';
      btn.title = session.title;
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="chat-title">${escapeHtml(session.title)}</span>
      `;
      btn.addEventListener('click', () => onSelect(session.id));

      const delBtn = document.createElement('button');
      delBtn.className = 'chat-delete-btn';
      delBtn.title = 'Delete chat';
      delBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      `;
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onDelete(session.id);
      });

      item.appendChild(btn);
      item.appendChild(delBtn);
      elements.recentChatsList.appendChild(item);
    });
  }

  // ── Telemetry Dashboard Updates ────────────────────────────────────

  function updateTelemetry({
    model = 'gemini-3.5-flash',
    latencyMs = null,
    messageCount = 0,
    totalTokens = 0,
    promptTokens = 0,
    responseTokens = 0,
    intent = 'General',
    isApiKeyConfigured = true,
  }) {
    if (elements.telemetryModelName) elements.telemetryModelName.textContent = model.replace('-', ' ').toUpperCase();
    if (elements.modelBadgeText) elements.modelBadgeText.textContent = model;
    if (elements.statMessageCount) elements.statMessageCount.textContent = messageCount;
    if (elements.statTotalTokens) elements.statTotalTokens.textContent = totalTokens.toLocaleString();
    if (elements.statDetectedIntent) elements.statDetectedIntent.textContent = (intent || 'General').toUpperCase();
    if (elements.statPromptTokens) elements.statPromptTokens.textContent = `Prompt: ${promptTokens.toLocaleString()} tok`;
    if (elements.statResponseTokens) elements.statResponseTokens.textContent = `Response: ${responseTokens.toLocaleString()} tok`;
    
    if (latencyMs && elements.telemetryLatencyVal) {
      elements.telemetryLatencyVal.textContent = `${latencyMs} ms`;
    }

    // Context capacity percentage (estimate against 32,000 token window)
    const MAX_CONTEXT = 32000;
    const pct = Math.min(100, Math.max(1, Math.round((totalTokens / MAX_CONTEXT) * 100)));
    if (elements.contextMeterPct) elements.contextMeterPct.textContent = `${pct}%`;
    if (elements.contextMeterFill) elements.contextMeterFill.style.width = `${pct}%`;

    // API Health indicators
    if (elements.healthApiDot && elements.healthApiText) {
      if (isApiKeyConfigured) {
        elements.healthApiDot.className = 'health-dot online';
        elements.healthApiText.textContent = 'Configured';
      } else {
        elements.healthApiDot.className = 'health-dot warning';
        elements.healthApiText.textContent = 'Demo Mode';
      }
    }
  }

  // ── Layout Panels & Drawers ────────────────────────────────────────

  function toggleLeftSidebar(forceState = null) {
    if (!elements.leftSidebar) return;
    const isActive = elements.leftSidebar.classList.contains('mobile-active');
    const newState = forceState !== null ? forceState : !isActive;

    if (newState) {
      elements.leftSidebar.classList.add('mobile-active');
      if (elements.sidebarOverlay) elements.sidebarOverlay.classList.add('active');
    } else {
      elements.leftSidebar.classList.remove('mobile-active');
      if (elements.sidebarOverlay) elements.sidebarOverlay.classList.remove('active');
    }
  }

  function toggleRightSidebar(forceState = null) {
    if (!elements.rightSidebar) return;
    const isCollapsed = elements.rightSidebar.classList.contains('collapsed');
    const shouldCollapse = forceState !== null ? !forceState : !isCollapsed;

    if (shouldCollapse) {
      elements.rightSidebar.classList.add('collapsed');
      elements.rightSidebar.classList.remove('active');
      if (elements.rightPanelToggleBtn) elements.rightPanelToggleBtn.classList.remove('active');
      if (elements.rightPanelOverlay) elements.rightPanelOverlay.classList.remove('active');
    } else {
      elements.rightSidebar.classList.remove('collapsed');
      elements.rightSidebar.classList.add('active');
      if (elements.rightPanelToggleBtn) elements.rightPanelToggleBtn.classList.add('active');
      if (elements.rightPanelOverlay && window.innerWidth <= 1280) elements.rightPanelOverlay.classList.add('active');
    }
  }

  function setSessionTitle(title) {
    if (elements.sessionDisplayTitle) {
      elements.sessionDisplayTitle.textContent = title || 'New Conversation';
    }
  }

  // ── Modals ─────────────────────────────────────────────────────────

  function openModal(modalEl) {
    if (modalEl) modalEl.classList.add('active');
  }

  function closeModal(modalEl) {
    if (modalEl) modalEl.classList.remove('active');
  }

  return {
    init,
    appendMessage,
    showTypingIndicator,
    removeTypingIndicator,
    setWelcomeHeroVisible,
    renderRecentChats,
    updateTelemetry,
    toggleLeftSidebar,
    toggleRightSidebar,
    setSessionTitle,
    toggleVoiceInput,
    showToast,
    openModal,
    closeModal,
    scrollToBottom,
    formatTime,
  };
})();

// Export globally
window.UIService = UIService;
