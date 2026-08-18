#!/usr/bin/env bash
# Start the BISINDO Trans demo.
set -e
cd "$(dirname "$0")"

PORT="${PORT:-3000}"

# install deps (first run)
python3 -m pip install --user --break-system-packages -q -r requirements.txt

# make sure NLTK tokenizer data is present
python3 - <<'PY'
import nltk
for p in ("punkt", "punkt_tab"):
    try:
        nltk.download(p, quiet=True)
    except Exception:
        pass
PY

echo "Starting demo on http://0.0.0.0:${PORT}"
PORT="$PORT" python3 server/app.py
