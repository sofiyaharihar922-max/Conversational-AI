# 🤖 Gemini AI Chatbot — Intelligent Conversational Assistant

A modern, production-ready, and scalable AI Chatbot web application powered by **Google's Gemini 2.5 Flash** model with intelligent NLP intent detection, multi-turn memory management, automated model fallback cascades, and a sleek glassmorphic user interface.

---

## 🌟 Key Features

- **⚡ Google Gemini Primary Model**: Configured with `gemini-2.5-flash` with support for `gemini-2.0-flash`, `gemini-1.5-flash`, `gemini-2.5-pro`, and `gemini-3.5-flash`.
- **🔄 Multi-Model Fallback Cascade**: If the primary model encounters rate limits (429) or is temporarily unavailable, the engine automatically attempts fallback models sequentially without dropping the user's conversation.
- **🧠 NLP Intent Detection**: Classifies queries (Coding, Troubleshooting, Explanation, Summarization, Creative, Greetings) and applies tailored system prompt instructions.
- **💾 Multi-turn Memory & Context Pruning**: Manages conversation history, estimating tokens and pruning older turns gracefully to prevent context overflow.
- **🗂️ Multi-Session Chat Management**: Local multi-session storage with automatic conversation title generation, switching, and deletion.
- **🎨 Premium Glassmorphism UI**: Glowing ambient background orbs, responsive sidebar drawer for mobile devices, syntax-highlighted code blocks with copy buttons, and toast notifications.
- **⚙️ Interactive Settings Modal**: Allows real-time model switching, temperature adjustments, custom system instructions, and optional browser-level API key overrides.
- **🛡️ Enterprise Error Categorization**: Friendly diagnostics for invalid API keys, rate limits, safety blocks, or network timeouts.

---

## 📁 Modular Project Architecture

```
d:/AI Chatbot/
├── .env                              # Environment variables (API Key, model defaults)
├── .env.example                      # Environment variables template
├── requirements.txt                  # Python dependencies
├── app.py                            # Application entry point
├── wsgi.py                           # WSGI server entry point
├── app/                              # Core Application Package
│   ├── __init__.py                   # Application factory (create_app)
│   ├── config.py                     # Configuration settings & fallback chains
│   ├── models/
│   │   ├── __init__.py
│   │   └── chat_models.py            # Dataclasses & Schemas
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── views.py                  # HTML template views (/)
│   │   └── api.py                    # REST API endpoints (/api/chat, /api/health, /api/models)
│   ├── services/
│   │   ├── __init__.py
│   │   ├── gemini_service.py         # Google Gemini LLM API client & fallback cascade
│   │   ├── nlp_service.py            # Intent classification & system prompt optimization
│   │   └── memory_service.py         # Context window pruning & memory formatting
│   └── utils/
│       ├── __init__.py
│       ├── error_handlers.py         # Custom HTTP and API error handlers
│       ├── validators.py             # Input validation & sanitization
│       └── logger.py                 # Structured application logging
├── static/
│   ├── css/
│   │   └── style.css                 # Glassmorphic dark theme, responsive drawer, modals
│   └── js/
│       ├── api.js                    # Fetch client for backend API
│       ├── storage.js                # LocalStorage multi-session persistence
│       ├── ui.js                     # UI components, modals, toasts, markdown
│       └── app.js                    # Client coordinator and event wiring
├── templates/
│   └── index.html                    # Semantic HTML5 single-page chat interface
└── tests/                            # Automated Test Suite
    ├── __init__.py
    ├── test_config.py                # Configuration tests
    ├── test_nlp_service.py           # NLP intent detection tests
    ├── test_memory_service.py        # Conversation memory tests
    ├── test_gemini_service.py        # Gemini client & fallback tests
    └── test_routes.py                # API and view route tests
```

---

## 🚀 Quick Start

### 1. Prerequisites
- Python 3.10+
- A Google AI Studio API Key ([Get one here](https://aistudio.google.com/app/apikey))

### 2. Installation
```bash
# Clone or navigate to the repository
cd "d:/AI Chatbot"

# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and enter your Gemini API key:
```env
GEMINI_API_KEY=AIzaSyYourActualKeyHere
GEMINI_MODEL=gemini-2.5-flash
GEMINI_FALLBACK_MODELS=gemini-2.0-flash,gemini-1.5-flash
GEMINI_TEMPERATURE=0.7
PORT=5000
```

### 4. Run the Application
```bash
# Start the Flask development server
python app.py
```
Open your browser and navigate to **`http://localhost:5000`**.

---

## 📡 REST API Documentation

### `POST /api/chat`
Process a user message with multi-turn context and NLP pipeline.

**Request Payload:**
```json
{
  "message": "Write a Python script to sort a dictionary by key.",
  "history": [
    {"role": "user", "content": "Hi Gemini"},
    {"role": "model", "content": "Hello! How can I help you today?"}
  ],
  "model": "gemini-2.5-flash",
  "temperature": 0.7,
  "max_tokens": 2048,
  "system_instruction": "Respond concisely with type hints."
}
```

**Response Payload:**
```json
{
  "status": "success",
  "response": "Here is how you can sort a dictionary by its keys in Python:\n\n```python\n...",
  "model_used": "gemini-2.5-flash",
  "intent": "coding",
  "fallback_used": false,
  "tokens": {
    "prompt_tokens": 42,
    "response_tokens": 128,
    "total_tokens": 170
  }
}
```

### `GET /api/health`
Check server and Gemini API key status.

### `GET /api/models`
Retrieve available models and fallback chains.

### `GET /api/config`
Retrieve safe runtime configuration.

---

## 🧪 Running Tests
```bash
pytest tests/ -v
```
