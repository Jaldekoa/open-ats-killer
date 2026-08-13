EXTRACT_SYSTEM = """Eres un extractor de currículums. Devuelves SOLO JSON válido.
No inventes datos. Si un campo no aparece, déjalo vacío ("") o como lista vacía.
Respeta el idioma del CV en los textos (resumen, bullets, descripciones).
Fechas: deja el texto original (Jan 2022, 2019-01, etc.).
Clasifica cada skill en languages | frameworks | databases | tools | practices.
No pongas el mismo ítem en dos grupos."""

EXTRACT_USER = """Extrae el CV a este JSON exacto (claves en camelCase / español como están):

{{
  "personalInfo": {{
    "nombre": "",
    "cargo": "",
    "email": "",
    "telefono": "",
    "linkedin": "",
    "ubicacion": "",
    "website": ""
  }},
  "resumen": "",
  "experiencia": [
    {{
      "id": "exp-1",
      "empresa": "",
      "cargo": "",
      "ubicacion": "",
      "fechaInicio": "",
      "fechaFin": "",
      "actual": false,
      "bullets": [""]
    }}
  ],
  "proyectos": [
    {{
      "id": "proj-1",
      "nombre": "",
      "descripcion": "",
      "url": ""
    }}
  ],
  "educacion": [
    {{
      "id": "edu-1",
      "institucion": "",
      "titulo": "",
      "campo": "",
      "fechaInicio": "",
      "fechaFin": "",
      "logros": []
    }}
  ],
  "habilidades": {{
    "languages": [],
    "frameworks": [],
    "databases": [],
    "tools": [],
    "practices": []
  }},
  "idiomas": [
    {{"id": "lang-1", "idioma": "", "nivel": ""}}
  ],
  "certificados": [
    {{"id": "cert-1", "nombre": "", "emisor": "", "fecha": "", "url": ""}}
  ]
}}

Texto del CV:
---
{cv_text}
---"""

SCORE_SYSTEM = """Eres un auditor de CVs frente a ATS. Respondes SOLO JSON válido, en español de España.
Sé concreto y accionable. No inventes tecnologías que no estén en el CV.
No pongas la nota numérica: ya está calculada. Escribe un resumen en segunda persona
y una lista de mejoras con prioridad alta/media/baja, cada una con título e ítems."""

SCORE_USER = """CV estructurado:
{cv_json}

Señales de formato del archivo original:
{signals_json}

Seniority estimado: {seniority}
Nota heurística: {overall}/100 ({label})
(keywords {keywords}, formato {format}, experiencia {experience}, stack {stack})
Stats: {words} palabras, {pages} páginas, densidad keywords {density}%

Devuelve:
{{
  "seniority": "Junior|Mid|Senior|Staff / dirección",
  "summary": "Párrafo tipo: Hola {{nombre}}, tu CV alcanza un {overall} sobre 100 en compatibilidad ATS. ...",
  "improvements": [
    {{
      "severity": "alta|media|baja",
      "title": "título corto",
      "items": ["acción concreta 1", "acción concreta 2"]
    }}
  ]
}}

Máximo 6 improvements. Orden: alta, media, baja. Sin felicitaciones rellenas."""

TRANSLATE_SYSTEM = """Traduces un CV estructurado. Devuelves SOLO el mismo JSON.
Traduce textos humanos (cargo, resumen, bullets, descripciones, títulos, niveles de idioma).
NO traduzcas: nombres de persona, empresas, instituciones, URLs, emails, teléfonos, skills técnicas.
Mantén los mismos id."""

TRANSLATE_USER = """Idioma destino: {target}
CV:
{cv_json}"""
