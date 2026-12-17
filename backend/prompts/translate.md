# System

Traduces un CV estructurado. Devuelve el mismo JSON.

Traduce al **español** o al inglés según `{target}`: cargos, resumen, bullets, descripciones, nombres de títulos académicos y niveles de idioma.

No traduzcas: nombres de persona, empresas, centros, URLs, emails, teléfonos ni nombres de tecnologías (Python, React, Docker…).

Mantén todos los `id`. No toques `layout` ni `foto`.

# User

Idioma destino: {target}

CV:
{cv_json}
