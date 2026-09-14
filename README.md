# Open ATS Killer

Versión **libre y gratuita** de [ATS Killer](https://cv.nan.builders/). Analiza y edita un CV **en local**: subes PDF, DOCX, TXT o Markdown; Ollama extrae los datos y calcula una nota ATS; a la izquierda editas los campos y a la derecha ves el CV en una plantilla de una columna.

Sin cuenta. El archivo no se guarda en ningún servidor: solo vive en la memoria de la petición y, si quieres seguir editando, en el `localStorage` del navegador.

## Qué hace (v1)

- Extrae el CV al mismo JSON que guarda [cv.nan.builders](https://cv.nan.builders/editor) en `localStorage` (`personalInfo`, `experiencia`, `habilidades` por grupos, etc.).
- Informe ATS: anillo, relato, palabras/páginas/densidad, skills y mejoras ALTA / MEDIA / BAJA.
- Editor: campos a la izquierda, plantilla Harvard (Daniel Blanco) a la derecha. Vista previa en hojas A4 si el CV ocupa más de una página.
- Recalcula la nota **solo** al pulsar «Recalcular nota con IA» (o al subir el archivo). Traduce con Ollama. Exporta Markdown y un PDF A4 **solo del CV**.
- Ordena y oculta secciones. Foto circular en cabecera si la subes. Sección de certificados.
- **LinkedIn**: sube el PDF del perfil y mejora titular, About y visibilidad.
- **CV vs oferta**: keywords que faltan y cambios concretos en el CV.
- **Analizar oferta**: lo que dice, lo que no dice y si merece tu tiempo.

No compara contra una oferta. No publica en LinkedIn.

## Requisitos

- [Docker](https://docs.docker.com/get-docker/) (Compose v2)
- [Ollama](https://ollama.com) en el **host**, con al menos un modelo descargado

Ollama no corre dentro de Compose: así se reutilizan los modelos que ya tienes en el disco.

```bash
# Fedora / RHEL / Linux
curl -fsSL https://ollama.com/install.sh | sh
ollama serve          # si no corre ya como servicio
ollama pull qwen2.5:7b
```

En Windows, instala [Ollama](https://ollama.com/download) y el modelo desde PowerShell: `ollama pull qwen2.5:7b`.

## Arranque

```bash
git clone <este-repo> ats-killer
cd ats-killer

copy .env.example .env          # Windows
# cp .env.example .env          # Linux / macOS

docker compose up --build
```

Abre [http://127.0.0.1:4321](http://127.0.0.1:4321). Si no tienes un CV a mano, usa «Ver ejemplo» o sube `examples/lucia-navarro.md`. Extraer y puntuar un archivo real exige Ollama en marcha en el host.

El modelo por defecto sale de `OLLAMA_MODEL` en el `.env` de la **raíz**. En la landing puedes cambiarlo entre los tags que liste `ollama list`; esa elección vive en el navegador y no pisa el `.env`.

Variables en `.env.example`. Las más útiles:

| Variable | Default | Qué es |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Dónde escucha Ollama en el host. Dentro de Docker se reescribe a `host.docker.internal`. |
| `OLLAMA_MODEL` | `qwen2.5:7b` | Modelo por defecto |
| `OLLAMA_TEMPERATURE` | `0` | `0` deja la nota estable. **`1` aumenta la variabilidad**, no la reduce. |
| `MAX_UPLOAD_MB` | `5` | Tope de subida |

No copies el `.env` a `apps/api/.env`: la API y Compose leen el de la raíz.

## Monorepo

```
ats-killer/
  docker-compose.yml
  apps/api/             FastAPI + LangChain + Ollama
    prompts/            extract.md, score.md, translate.md  ← edítalos
  apps/web/             Astro + React (islas)
```

### Prompts

La extracción, la nota y la traducción salen del modelo. LangChain fuerza un JSON con el schema de Pydantic (`with_structured_output`).

Los textos viven en `apps/api/prompts/*.md`, con encabezados `# System` y `# User`. Un `{placeholder}` se rellena en Python. No hace falta tocar código para cambiar el criterio de la nota.

`score.md` es agnóstico al idioma del CV: puntúa igual un currículum en español o en inglés y responde en el idioma del documento. Las listas de tecnologías del markdown son **ejemplos** para clasificar skills, no un diccionario cerrado.

Temperatura: deja `OLLAMA_TEMPERATURE=0`. Con `1` el mismo CV puede salir 72 y luego 84.

### API

| Método | Ruta | Qué hace |
| --- | --- | --- |
| `GET` | `/api/health` | ¿Ollama vivo? Lista los modelos instalados y comprueba el activo. |
| `POST` | `/api/analyze` | Archivo → CV estructurado + informe del modelo |
| `POST` | `/api/score` | JSON del CV → nota del modelo |
| `POST` | `/api/translate` | Traduce el borrador a `en` o `es` |

Cabecera opcional `X-Ollama-Model`: usa ese tag en la petición en vez del `OLLAMA_MODEL` del `.env`.

El borrador vive en el navegador bajo `ats-killer:cv-editor-draft`. La forma del JSON está en `examples/localhost-cv-editor-draft.txt`.

El parseo (pdfplumber / python-docx) va primero. El LLM solo ve texto. Un PDF escaneado sin capa de texto fallará: el OCR queda fuera de la v1. La nota la asigna el modelo; el editor no la cambia al teclear.

### Frontend

Astro sirve la landing y el editor. Las partes interactivas son islas React. En Compose, nginx en `:4321` proxea `/api` al backend.

## Licencia

MIT. Úsala, forkéeala, rómpela. No mandes CVs de otras personas a un modelo que no controles.
