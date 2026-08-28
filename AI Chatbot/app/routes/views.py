"""
Web views route Blueprint.
Renders the main single-page chat application.
"""

from flask import Blueprint, render_template

views_bp = Blueprint("views", __name__)


@views_bp.get("/")
def index():
    """Render main application template."""
    return render_template("index.html")
