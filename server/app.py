"""
BISINDO Trans demo backend.

Pipeline:
    camera (browser) -> hand landmarks (MediaPipe, browser)
      -> gloss tokens -> [this server] bisindo-trans -> Indonesian
      -> english.py -> English

The heavy vision part runs in the user's browser; this server does the
gloss -> Indonesian (via the real `bisindotrans` package) -> English step.
"""

import os
import sys

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

# make repo root importable so we use the vendored bisindotrans package
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from bisindotrans import Translator  # noqa: E402
from english import translate_to_english  # noqa: E402

WEB_DIR = os.path.join(ROOT, "web")
MODEL_PATH = os.path.join(ROOT, "server", "ngram_trained.pkl")

app = Flask(__name__, static_folder=None)
CORS(app)

print("[app] initialising bisindo-trans Translator (ngram)...")
translator = Translator(model_type="ngram", model_path=MODEL_PATH)
print("[app] ready.")


@app.route("/")
def index():
    return send_from_directory(WEB_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(WEB_DIR, path)


@app.route("/api/health")
def health():
    return jsonify({"ok": True, "ready": translator.is_ready})


@app.route("/api/translate", methods=["POST"])
def translate():
    data = request.get_json(force=True) or {}
    glosses = data.get("glosses", [])
    method = data.get("method", "beam")

    if isinstance(glosses, list):
        gloss_str = " ".join(str(g) for g in glosses)
    else:
        gloss_str = str(glosses)

    gloss_str = gloss_str.strip()
    if not gloss_str:
        return jsonify({"glosses": "", "indonesian": "", "english": "", "unknown": []})

    try:
        indonesian = translator.translate(gloss_str, method=method)
    except Exception as e:  # keep the demo alive on odd input
        return jsonify({"error": str(e), "glosses": gloss_str}), 500

    english, unknown = translate_to_english(indonesian)

    return jsonify(
        {
            "glosses": gloss_str,
            "indonesian": indonesian,
            "english": english,
            "unknown": unknown,
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    app.run(host="0.0.0.0", port=port, debug=False)
