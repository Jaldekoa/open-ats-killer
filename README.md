<div align="center">

# Open ATS Killer

**Analiza, puntúa y mejora tu CV con la IA que elijas. Gratis, open source y sin cuenta.**

[![CI / Deploy](https://github.com/Jaldekoa/open-ats-killer-old/actions/workflows/deploy.yml/badge.svg)](https://github.com/Jaldekoa/open-ats-killer-old/actions/workflows/deploy.yml)
[![Demo](https://img.shields.io/badge/demo-open--ats--killer.jaldekoa.workers.dev-0f1f3d)](https://open-ats-killer.jaldekoa.workers.dev/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A522-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

![Astro](https://img.shields.io/badge/Astro-BC52EE?logo=astro&logoColor=white)
![React](https://img.shields.io/badge/React-149ECA?logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-E36002?logo=hono&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain.js-1C3C3C?logo=langchain&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?logo=cloudflare&logoColor=white)

[**Probar la demo →**](https://open-ats-killer.jaldekoa.workers.dev/)

![Informe ATS](docs/screenshots/analisis.png)

</div>

Versión **libre y gratuita** de [ATS Killer](https://cv.nan.builders/). Subes tu CV en PDF, DOCX, TXT o Markdown, el modelo extrae los datos y le pone una nota ATS. Luego lo editas: a la izquierda los campos, a la derecha el CV en una plantilla de una columna que los ATS leen sin problemas.

Funciona con **Anthropic (Claude)**, **OpenAI (ChatGPT)**, **Google (Gemini)** o un modelo local con **Ollama**. Con los tres primeros pones tu propia API key en la web; con Ollama todo se queda en tu máquina.

> [!NOTE]
> El servidor no guarda nada. El CV vive en la memoria de la petición y solo se manda al proveedor de IA que elijas. Tu API key tampoco se guarda ni se registra. El borrador queda en el `localStorage` de tu navegador para que puedas seguir editando.

## Índice

- [Qué hace](#qué-hace)
- [Capturas](#capturas)
- [Cómo funciona](#cómo-funciona)
- [Arranque en local](#arranque-en-local)
- [Configuración](#configuración)
- [Monorepo](#monorepo)
- [API](#api)
- [Despliegue en Cloudflare](#despliegue-en-cloudflare)
- [Licencia](#licencia)

## Qué hace

| | |
| --- | --- |
| 📊 **Informe ATS** | Nota de 0 a 100 con desglose (keywords, formato, experiencia, stack), palabras, páginas, densidad de keywords, skills detectadas y mejoras por prioridad (alta, media, baja). |
| ✏️ **Editor** | Campos a la izquierda y plantilla Harvard a la derecha, paginada en hojas A4. Ordena y oculta secciones, añade foto y certificados. |
| 📄 **Exportar** | PDF A4 con **texto real** (no una imagen), legible por cualquier ATS, y Markdown. |
| 🌍 **Traducir** | Traduce el CV entre español e inglés con IA. |
| 💼 **LinkedIn** | Sube el PDF de tu perfil y mejora titular, *About* y visibilidad. |
| 🎯 **CV vs oferta** | Keywords que te faltan y cambios concretos para una oferta. |
| 🔍 **Analizar oferta** | Lo que dice, lo que no dice y si merece tu tiempo. Por texto, URL o archivo. |

La nota solo se recalcula cuando pulsas «Recalcular nota con IA» (o al subir el archivo): el editor no la cambia mientras escribes.

## Capturas

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/home.png" alt="Página de inicio" /><p align="center"><b>Inicio</b>: arrastra tu CV</p></td>
    <td width="50%"><img src="docs/screenshots/proveedor.png" alt="Diálogo Proveedor de IA" /><p align="center"><b>Proveedor de IA</b>: elige modelo y pon tu key</p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/editor.png" alt="Editor de CV" /><p align="center"><b>Editor</b>: campos a la izquierda, vista previa ATS a la derecha</p></td>
  </tr>
</table>

<sub>Las capturas usan el CV de ejemplo que trae la app («Ver ejemplo de análisis»).</sub>

## Cómo funciona

```mermaid
flowchart LR
    U([Tú]) -->|CV + key del proveedor| W

    subgraph W[Navegador]
        UI[Astro + React]
        LS[(localStorage<br/>borrador y prefs)]
        UI <--> LS
    end

    W -->|"/api/* + cabeceras X-LLM-*"| API

    subgraph API[Backend · Hono]
        P[Parsers<br/>PDF · DOCX · TXT · MD]
        C[Cadenas LangChain.js<br/>prompts/*.md]
        V[Validación Zod<br/>shared/]
        P --> C --> V
    end

    C -->|tu key| A[Anthropic]
    C -->|tu key| O[OpenAI]
    C -->|tu key| G[Gemini]
    C -.->|solo en local| OL[Ollama]
```

El parseo va primero y el modelo solo ve texto. Cuando el usuario sube un CV:

```mermaid
sequenceDiagram
    autonumber
    participant B as Navegador
    participant H as API (Hono)
    participant L as Proveedor de IA
    B->>H: POST /api/analyze (archivo + X-LLM-Provider/Model/Key)
    H->>H: Extrae texto y señales de formato (columnas, tablas, imágenes)
    H->>L: prompt extract.md
    L-->>H: JSON del CV
    H->>L: prompt score.md (CV + señales)
    L-->>H: nota, desglose y mejoras
    H->>H: Repara y valida el JSON con Zod
    H-->>B: AnalysisResult
    B->>B: Guarda el borrador en localStorage
```

> [!WARNING]
> Un PDF escaneado o exportado como imagen no tiene texto que leer, igual que le pasaría a un ATS real. La app lo detecta y te avisa: sube el DOCX o un PDF con texto.

## Arranque en local

**Requisitos:** [Node.js](https://nodejs.org) 22 o superior y una de estas dos cosas:

- Una API key de [Anthropic](https://platform.claude.com/settings/keys), [OpenAI](https://platform.openai.com/api-keys) o [Google AI Studio](https://aistudio.google.com/apikey).
- [Ollama](https://ollama.com/download) con al menos un modelo descargado, por ejemplo `ollama pull qwen2.5:7b`.

```bash
git clone https://github.com/Jaldekoa/open-ats-killer-old.git open-ats-killer
cd open-ats-killer
npm install

cp .env.example .env      # opcional; en Windows: copy .env.example .env
npm run dev
```

`npm run dev` arranca a la vez el backend (`:8000`) y la web (`:4321`). Abre <http://127.0.0.1:4321>.

Arriba a la derecha, **Configura la IA** abre el diálogo del proveedor: elige proveedor, pega tu API key (o la dirección de Ollama) y el modelo. La lista de modelos se la pide al propio proveedor, así que siempre está al día. Si no tienes un CV a mano, pulsa «Ver ejemplo de análisis».

### Tu API key

- Por defecto solo dura mientras tengas la pestaña abierta (`sessionStorage`).
- Si marcas «Recordar en este navegador», se guarda en `localStorage` hasta que pulses «Borrar keys guardadas». No lo marques en un equipo compartido.
- Viaja en una cabecera con cada petición y el backend la reenvía al proveedor. No la guarda ni la escribe en los logs.

## Configuración

En local, las variables van en `.env` (todas documentadas en [`.env.example`](.env.example)). En Cloudflare, en `vars` de [`wrangler.jsonc`](wrangler.jsonc). En ningún caso van API keys.

| Variable | Default | Qué es |
| --- | --- | --- |
| `LLM_PROVIDERS` | `anthropic,openai,google,ollama` | Proveedores que ofrece la web |
| `LLM_DEFAULT_PROVIDER` | `ollama` | Proveedor preseleccionado la primera vez |
| `LLM_TEMPERATURE` | `0` | `0` deja la nota estable; con `1` el mismo CV puede sacar 72 y luego 84 |
| `LLM_MAX_TOKENS` | `16000` | Tope de tokens de salida |
| `LLM_TIMEOUT_MS` | `600000` | Tiempo máximo por llamada al modelo |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Dónde escucha Ollama |
| `OLLAMA_ALLOW_CUSTOM_URL` | `true` | Si la web puede indicar otro host de Ollama |
| `OLLAMA_MODEL` | `qwen2.5:7b` | Modelo de Ollama preseleccionado |
| `MAX_UPLOAD_MB` | `5` | Tope de subida |
| `MAX_CHARS` | `14000` | Caracteres del CV u oferta que se mandan al modelo |
| `SITE_URL` | `https://open-ats-killer.jaldekoa.workers.dev` | Solo en el build de la web: dominio público para la URL canónica, el sitemap y la imagen al compartir en redes. Si despliegas un fork, ponlo como variable `SITE_URL` en GitHub (*Settings → Secrets and variables → Actions → Variables*). |

### Prompts

Viven en [`backend/prompts/`](backend/prompts) como Markdown, con encabezados `# System` y `# User`. Un `{placeholder}` se rellena en el backend (`{{` y `}}` son llaves literales). En local se releen en cada petición: puedes cambiar el criterio de la nota sin reiniciar.

`score.md` puntúa igual un CV en español o en inglés y responde en el idioma del documento. El modelo responde JSON; el backend lo repara si llega cortado, reintenta si no es válido y lo valida con los schemas de `shared/`.

## Monorepo

Tres workspaces de npm:

```
open-ats-killer/
├── shared/             schemas Zod y tipos comunes (CV, informes, proveedores)
├── backend/            Hono + LangChain.js
│   ├── prompts/        extract.md, score.md, translate.md, …
│   └── src/
│       ├── app.ts      rutas /api/*
│       ├── llm/        proveedores, JSON y errores
│       ├── parsers/    PDF (unpdf), DOCX (mammoth), texto, LinkedIn
│       ├── server.ts   arranque en Node
│       └── worker.ts   arranque en Cloudflare Workers
├── frontend/           Astro + React (islas) + Tailwind
├── docs/screenshots/   capturas del README
├── wrangler.jsonc      despliegue en Cloudflare
└── .github/workflows/  CI y despliegue
```

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Backend y web en local, con recarga |
| `npm test` | Tests de los tres workspaces |
| `npm run typecheck` | TypeScript en los tres workspaces |
| `npm run build` | Build estático de la web |
| `npm run preview:cf` | La app entera en local con el runtime de Cloudflare (`:8787`) |
| `npm run deploy` | Build y despliegue en Cloudflare |

## API

| Método | Ruta | Qué hace |
| --- | --- | --- |
| `GET` | `/api/health` | Estado del servidor y proveedores disponibles |
| `GET` | `/api/models` | Modelos que ofrece el proveedor con esa key (o ese Ollama) |
| `POST` | `/api/analyze` | Archivo → CV estructurado + informe |
| `POST` | `/api/score` | JSON del CV → nota |
| `POST` | `/api/translate` | Traduce el borrador a `en` o `es` |
| `POST` | `/api/linkedin` | PDF de LinkedIn → informe del perfil |
| `POST` | `/api/match`, `/api/match/file` | CV vs oferta |
| `POST` | `/api/oferta`, `/api/oferta/file` | Análisis de una oferta (texto, URL o archivo) |

El proveedor va en cabeceras: `X-LLM-Provider` (`anthropic`, `openai`, `google` u `ollama`), `X-LLM-Model`, `X-LLM-Key` y, para Ollama, `X-Ollama-Url`. Los errores salen como `{ "detail": "…" }`. La forma del borrador que guarda el navegador está en [`examples/localhost-cv-editor-draft.txt`](examples/localhost-cv-editor-draft.txt).

## Despliegue en Cloudflare

Un único Worker sirve la web (el build de `frontend/dist` como *static assets*) y la API (`/api/*`). Al compartir dominio no hace falta CORS ni configurar la URL de la API.

```mermaid
flowchart LR
    GH[push a main] --> CI[GitHub Actions<br/>typecheck · tests · build]
    CI --> D[wrangler deploy]
    D --> CF

    subgraph CF[Cloudflare Worker]
        AS[Static assets<br/>frontend/dist]
        WK[Hono<br/>/api/*]
    end

    V([Visitante]) --> CF
    WK --> LLM[Anthropic · OpenAI · Gemini]
```

### Despliegue automático (GitHub Actions)

El workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) pasa typecheck, tests y build en cada push y pull request. En cada push a `main`, además, despliega. Necesita dos secretos en *Settings → Secrets and variables → Actions*:

| Secreto | De dónde sale |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | *My Profile → API Tokens → Create Token*, plantilla **Edit Cloudflare Workers** |
| `CLOUDFLARE_ACCOUNT_ID` | Panel de Cloudflare, *Workers & Pages*, columna derecha (*Account ID*) |

### Despliegue manual

```bash
npx wrangler login     # solo la primera vez
npm run deploy
```

### A tener en cuenta

- **Plan:** hace falta **Workers Paid**. Leer un PDF de 2 páginas gasta unos 60–100 ms de CPU y el plan Free corta a los 10 ms. Esperar al modelo no cuenta como CPU.
- **Sin Ollama:** la versión en la nube ofrece Claude, OpenAI y Gemini. El Worker no puede llegar al Ollama del ordenador de quien visita la web; para usar Ollama, arranca la app en local.
- **Sin secretos de IA:** cada visitante pone su propia key. Los logs del Worker solo registran tamaños, proveedor, modelo y errores, nunca el contenido del CV ni la key.

## Licencia

[MIT](LICENSE). Úsala, forkéala, rómpela. No mandes CVs de otras personas a un modelo que no controles.
