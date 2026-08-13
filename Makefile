.PHONY: help install install-api install-web model api web dev

API_DIR := apps/api
WEB_DIR := apps/web
MODEL ?= qwen2.5:7b

help:
	@echo "ATS Killer — comandos"
	@echo "  make install   Instala API (uv + Python 3.12) y frontend (npm)"
	@echo "  make model     Descarga el modelo de Ollama ($(MODEL))"
	@echo "  make api       Arranca FastAPI en :8000"
	@echo "  make web       Arranca Astro en :4321"
	@echo "  make test      Prompts y stats de la API"
	@echo "  make dev       Arranca API y frontend (necesita dos terminales; usa api + web)"

install: install-api install-web

install-api:
	cd $(API_DIR) && uv python install 3.12 && uv sync

install-web:
	cd $(WEB_DIR) && npm install

model:
	ollama pull $(MODEL)

api:
	cd $(API_DIR) && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

web:
	cd $(WEB_DIR) && npm run dev

test:
	cd $(API_DIR) && uv run --with pytest pytest -q
