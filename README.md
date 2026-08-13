# ATS Killer

Analiza y edita un CV **en local**. Subes PDF, DOCX, TXT o Markdown; Ollama extrae los datos y calcula una nota ATS; a la izquierda editas los campos y a la derecha ves el CV en una plantilla de una columna.

Libre, gratuito, sin cuenta. El archivo no se guarda en ningún servidor: solo vive en la memoria de la petición y, si quieres seguir editando, en el `localStorage` del navegador.

Inspirado en [cv.nan.builders](https://cv.nan.builders/), pero el modelo corre en tu máquina.

## Qué hace (v1)

- Extrae el CV al mismo JSON que guarda [cv.nan.builders](https://cv.nan.builders/editor) en `localStorage` (`personalInfo`, `experiencia`, `habilidades` por grupos, etc.).
- Informe ATS: anillo, relato, palabras/páginas/densidad, skills y mejoras ALTA / MEDIA / BAJA.
- Editor: campos a la izquierda, plantilla Harvard (Daniel Blanco) a la derecha.
- Recalcula la nota al editar. Traduce con Ollama. Exporta Markdown y un PDF A4 **solo del CV** (no de la web).
- Ordena y oculta secciones. Foto circular en cabecera si la subes. Sección de certificados.

No compara contra una oferta. No publica en LinkedIn.

## Requisitos

- [Ollama](https://ollama.com) en marcha
- Un modelo con buen JSON. Por defecto: `qwen2.5:7b`
- [uv](https://docs.astral.sh/uv/) (Python 3.12 lo instala uv)
- Node.js 20+

```bash
# Fedora / RHEL
curl -fsSL https://ollama.com/install.sh | sh
ollama serve          # si no corre ya como servicio
ollama pull qwen2.5:7b

curl -LsSf https://astral.sh/uv/install.sh | sh
```

## Arranque

```bash
git clone <este-repo> ats-killer
cd ats-killer

make install          # API + frontend
make test             # heurísticas, no necesita Ollama
make api              # http://127.0.0.1:8000
# otra terminal
make web              # http://127.0.0.1:4321
```

Abre [http://127.0.0.1:4321](http://127.0.0.1:4321). Si no tienes un CV a mano, usa «Ver ejemplo» o sube `examples/lucia-navarro.md`. Sin Ollama el ejemplo y la nota heurística funcionan; extraer un archivo real exige el modelo.

Variables en `.env.example`. Las más útiles:

| Variable | Default | Qué es |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Dónde escucha Ollama |
| `OLLAMA_MODEL` | `qwen2.5:7b` | Modelo a usar |
| `MAX_UPLOAD_MB` | `5` | Tope de subida |

Copia `.env.example` a `apps/api/.env` si quieres cambiarlas.

## Monorepo

```
ats-killer/
  apps/api/     FastAPI + LangChain + Ollama
  apps/web/     Astro + React (islas)
```

### API

| Método | Ruta | Qué hace |
| --- | --- | --- |
| `GET` | `/api/health` | ¿Ollama vivo y el modelo descargado? |
| `POST` | `/api/analyze` | Archivo → CV estructurado + informe |
| `POST` | `/api/score` | JSON del CV → nota (heurística si Ollama cae) |
| `POST` | `/api/translate` | Traduce el borrador a `en` o `es` |

El borrador vive en el navegador bajo `ats-killer:cv-editor-draft`. La forma del JSON está en `examples/localhost-cv-editor-draft.txt`.

El parseo (pdfplumber / python-docx) va primero. El LLM solo ve texto. Un PDF escaneado sin capa de texto fallará: el OCR queda fuera de la v1.

La nota combina reglas deterministas (tablas, columnas, métricas en los bullets, densidad de skills) con comentarios del modelo.

### Frontend

Astro sirve la landing y el editor. Las partes interactivas son islas React. El proxy de Vite reenvía `/api` a `:8000`.

## Licencia

MIT. Úsala, forkéeala, rómpela. No mandes CVs de otras personas a un modelo que no controles.
