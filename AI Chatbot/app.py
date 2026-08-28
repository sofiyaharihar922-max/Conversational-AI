"""
Gemini AI Chatbot — Main Application Entry Point.
Runs the development server using the modular Flask application factory.
"""

from app import create_app

app = create_app()

if __name__ == "__main__":
    host = app.config.get("HOST", "0.0.0.0")
    port = app.config.get("PORT", 5000)
    debug = app.config.get("DEBUG", True)

    print(f"\n[*] Starting Gemini AI Chatbot on http://{host}:{port} (debug={debug})")
    print(f"[+] Default Model: {app.config.get('GEMINI_MODEL')}")
    print(f"[~] Fallbacks: {app.config.get('GEMINI_FALLBACK_MODELS')}\n")

    app.run(host=host, port=port, debug=debug)
