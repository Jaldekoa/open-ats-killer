# Open ATS Killer

Versión **libre y gratuita** de [ATS Killer](https://cv.nan.builders/). Analiza y edita un CV con la IA que elijas: subes PDF, DOCX, TXT o Markdown; el modelo extrae los datos y calcula una nota ATS; a la izquierda editas los campos y a la derecha ves el CV en una plantilla de una columna.

Funciona con **Anthropic (Claude)**, **OpenAI (ChatGPT)**, **Google (Gemini)** o un modelo local con **Ollama**. Con los tres primeros pones tu propia API key en la web; con Ollama todo se queda en tu máquina.

Sin cuenta. El servidor no guarda el archivo ni tu API key: el CV vive en la memoria de la petición y se manda solo al proveedor de IA que elijas. Si quieres seguir editando, el borrador queda en el `localStorage` del navegador.

## Qué hace

- Extrae el CV al mismo JSON que guarda [cv.nan.builders](https://cv.nan.builders/editor) en `localStorage` (`personalInfo`, `experiencia`, `habilidades` por grupos, etc.).
- Informe ATS: anillo, relato, palabras/páginas/densidad, skills y mejoras ALTA / MEDIA / BAJA.
- Editor: campos a la izquierda, plantilla Harvard (Daniel Blanco) a la derecha. Vista previa en hojas A4 si el CV ocupa más de una página.
- Recalcula la nota **solo** al pulsar «Recalcular nota con IA» (o al subir el archivo). Traduce con IA. Exporta Markdown y un PDF A4 **solo del CV**, con texto real (no una imagen) para que los ATS lo lean: se genera con el diálogo de impresión del navegador («Guardar como PDF»).
- Ordena y oculta secciones. Foto circular en cabecera si la subes. Sección de certificados.
- **LinkedIn**: sube el PDF del perfil y mejora titular, About y visibilidad.
- **CV vs oferta**: keywords que faltan y cambios concretos en el CV.
- **Analizar oferta**: lo que dice, lo que no dice y si merece tu tiempo.

No publica en LinkedIn.

## Requisitos

- [Node.js](https://nodejs.org) 22 o superior (con npm).
- Una de estas dos cosas:
  - Una API key de [Anthropic](https://platform.claude.com/settings/keys), [OpenAI](https://platform.openai.com/api-keys) o [Google AI Studio](https://aistudio.google.com/apikey).
  - [Ollama](https://ollama.com) en tu máquina con al menos un modelo descargado.

Para Ollama:

```bash
# Linux
curl -fsSL https://ollama.com/install.sh | sh
ollama serve          # si no corre ya como servicio
ollama pull qwen2.5:7b
```

En Windows y macOS, instala [Ollama](https://ollama.com/download) y descarga el modelo: `ollama pull qwen2.5:7b`.

## Arranque

```bash
git clone <este-repo> open-ats-killer
cd open-ats-killer

npm install

copy .env.example .env          # Windows (opcional: sin .env se usan los valores por defecto)
# cp .env.example .env          # Linux / macOS

npm run dev
```

`npm run dev` arranca los dos servicios a la vez con `concurrently`: el backend en `:8000` y la web en `:4321`. Abre [http://127.0.0.1:4321](http://127.0.0.1:4321).

Arriba a la derecha está el botón **Proveedor de IA**: elige proveedor, pega tu API key (o la dirección de Ollama) y el modelo. La lista de modelos se la pide al propio proveedor, así que siempre está al día. La primera vez se preselecciona Ollama con el modelo de `OLLAMA_MODEL` si lo tienes descargado.

Si no tienes un CV a mano, usa «Ver ejemplo de análisis» o sube `examples/lucia-navarro.md`.

### La API key

- Por defecto la key solo dura mientras tengas la pestaña abierta (`sessionStorage`).
- Si marcas «Recordar en este navegador», se guarda en `localStorage` hasta que pulses «Borrar keys guardadas». No lo marques en un equipo compartido.
- Viaja en una cabecera con cada petición al backend, que la reenvía al proveedor. El backend no la guarda ni la escribe en los logs.

### Variables

Todas están en `.env.example`, en la raíz. Las más útiles:

| Variable | Default | Qué es |
| --- | --- | --- |
| `LLM_PROVIDERS` | `anthropic,openai,google,ollama` | Proveedores que ofrece la web |
| `LLM_DEFAULT_PROVIDER` | `ollama` | Proveedor preseleccionado la primera vez |
| `LLM_TEMPERATURE` | `0` | `0` deja la nota estable. **`1` aumenta la variabilidad**, no la reduce. Se aplica a Ollama y a los modelos de OpenAI que no son de razonamiento. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Dónde escucha Ollama |
| `OLLAMA_ALLOW_CUSTOM_URL` | `true` | Si la web puede indicar otro host de Ollama |
| `OLLAMA_MODEL` | `qwen2.5:7b` | Modelo de Ollama preseleccionado |
| `MAX_UPLOAD_MB` | `5` | Tope de subida |

Aquí no van API keys.

## Monorepo

Tres workspaces de npm:

```
open-ats-killer/
  package.json          workspaces + `npm run dev` (concurrently)
  shared/               schemas Zod y tipos comunes (CV, informes, proveedores)
  backend/              Hono + LangChain.js
    prompts/            extract.md, score.md, translate.md, …  ← edítalos
    src/app.ts          rutas /api/*
    src/llm/            proveedores, JSON y errores
    src/parsers/        PDF (pdfjs/unpdf), DOCX (mammoth), texto, LinkedIn
    src/server.ts       arranque en Node
    src/worker.ts       arranque en Cloudflare Workers
  frontend/             Astro + React (islas)
  wrangler.jsonc        despliegue en Cloudflare (web + API en un Worker)
```

Otros comandos:

```bash
npm test              # tests de los tres workspaces
npm run typecheck     # TypeScript en los tres workspaces
npm run build         # build estático del frontend
npm run dev:api       # solo el backend
npm run dev:web       # solo el frontend
npm run preview:cf    # build + la app entera en local con el runtime de Cloudflare (:8787)
npm run deploy        # build + despliegue en Cloudflare
```

### Prompts

La extracción, la nota, la traducción y los informes salen del modelo. El modelo responde JSON; el backend lo repara si llega cortado, reintenta si no es JSON y lo valida con los schemas de `shared/`.

Los textos viven en `backend/prompts/*.md`, con encabezados `# System` y `# User`. Un `{placeholder}` se rellena en el backend (`{{` y `}}` son llaves literales). En local se leen en cada petición: no hace falta reiniciar ni tocar código para cambiar el criterio de la nota.

`score.md` es agnóstico al idioma del CV: puntúa igual un currículum en español o en inglés y responde en el idioma del documento. Las listas de tecnologías del markdown son **ejemplos** para clasificar skills, no un diccionario cerrado.

Temperatura: deja `LLM_TEMPERATURE=0` con Ollama. Con `1` el mismo CV puede salir 72 y luego 84.

### API

| Método | Ruta | Qué hace |
| --- | --- | --- |
| `GET` | `/api/health` | Estado del servidor y proveedores disponibles |
| `GET` | `/api/models` | Modelos que ofrece el proveedor con esa key (o en ese Ollama) |
| `POST` | `/api/analyze` | Archivo → CV estructurado + informe del modelo |
| `POST` | `/api/score` | JSON del CV → nota del modelo |
| `POST` | `/api/translate` | Traduce el borrador a `en` o `es` |
| `POST` | `/api/linkedin` | PDF de LinkedIn → informe del perfil |
| `POST` | `/api/match`, `/api/match/file` | CV vs oferta |
| `POST` | `/api/oferta`, `/api/oferta/file` | Análisis de una oferta (texto, URL o archivo) |

El proveedor va en cabeceras: `X-LLM-Provider` (`anthropic`, `openai`, `google` u `ollama`), `X-LLM-Model`, `X-LLM-Key` y, para Ollama, `X-Ollama-Url`. Los errores salen como `{ "detail": "…" }`.

El borrador vive en el navegador bajo `ats-killer:cv-editor-draft`. La forma del JSON está en `examples/localhost-cv-editor-draft.txt`.

El parseo va primero y el LLM solo ve texto. Un PDF escaneado sin capa de texto fallará: el OCR queda fuera. La nota la asigna el modelo; el editor no la cambia al teclear.

### Frontend

Astro sirve la landing y el editor como sitio estático. Las partes interactivas son islas React. En desarrollo, Vite hace de proxy de `/api` al backend en `:8000`; desplegado, el mismo Worker sirve ambos.

## Desplegar en Cloudflare

Un único Worker sirve la web (el build estático de `frontend/dist`, como *static assets*) y la API (`/api/*`). Al estar en el mismo dominio no hace falta CORS ni configurar la URL de la API. Es el sustituto actual de Cloudflare Pages: no hace falta un proyecto de Pages aparte.

**Plan:** hace falta **Workers Paid** (5 $/mes). Leer un PDF de 2 páginas gasta ~60–100 ms de CPU y el plan Free corta a los 10 ms. Esperar la respuesta del modelo no cuenta como CPU. El bundle (~1,9 MB comprimido) cabe en cualquier plan.

**Desde tu máquina:**

```bash
npm install
npx wrangler login     # solo la primera vez
npm run deploy         # compila la web y despliega
```

Antes de desplegar puedes probarlo en local con el mismo runtime: `npm run preview:cf` y abre http://127.0.0.1:8787.

**Desde Git (Workers Builds):** en el panel de Cloudflare, *Workers & Pages → Create → Import a repository*, con directorio raíz `/`, build command `npm run build` y deploy command `npx wrangler deploy`.

**Configuración:** está en `wrangler.jsonc`, en `vars` (mismas variables que el `.env`, que en la nube no se usa). Por defecto ofrece Claude, OpenAI y Gemini, sin Ollama: el Worker no puede llegar al Ollama de quien visita la web. Quien quiera Ollama, que clone el repo y use `npm run dev`. Si tienes un Ollama accesible desde Internet, añade `ollama` a `LLM_PROVIDERS` y pon su URL en `OLLAMA_BASE_URL`.

No hay secretos que configurar: cada visitante pone su API key en la web, viaja cifrada (HTTPS) en cada petición y el Worker no la guarda ni la registra. Los logs del Worker (*observability*) solo registran tamaños, proveedor, modelo y errores: nunca el contenido del CV ni la key.

## Licencia

MIT. Úsala, forkéeala, rómpela. No mandes CVs de otras personas a un modelo que no controles.
