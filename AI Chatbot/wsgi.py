"""
WSGI Application Entry Point.
Use with production WSGI servers like Gunicorn or Waitress:
`gunicorn wsgi:app` or `waitress-serve --port=5000 wsgi:app`
"""

from app import create_app

app = create_app("production")

if __name__ == "__main__":
    app.run()
