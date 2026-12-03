"""WSGI entrypoint untuk PythonAnywhere (dan server WSGI lain yang mencari `application`).

Tidak memengaruhi Render (`render.yaml` / `Procfile` tetap memakai `backend/app.py`).
"""
import os
import sys

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BACKEND_DIR)

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


def _load_dotenv(env_path):
    """Muat file .env sederhana bila ada, tanpa dependensi tambahan."""
    if not os.path.isfile(env_path):
        return
    with open(env_path, encoding='utf-8') as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue
            k, v = line.split('=', 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k:
                os.environ.setdefault(k, v)


_load_dotenv(os.path.join(ROOT_DIR, '.env'))
os.environ.setdefault('AMBASIM_DEMO', '1')
os.environ.setdefault('CORS_ORIGINS', '*')

from app import app as application  # noqa: E402
