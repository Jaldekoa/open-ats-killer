from __future__ import annotations

import re

from app.schemas import CVData, FormatSignals, Improvement, ScoreBreakdown
from app.scoring.skills import flatten_skills
from app.scoring.stats import score_label

ACTION_VERBS = {
    "lideré",
    "lidere",
    "led",
    "managed",
    "gestioné",
    "gestione",
    "organicé",
    "organice",
    "desarrollé",
    "desarrolle",
    "implemented",
    "implementé",
    "implemente",
    "designed",
    "diseñé",
    "created",
    "creé",
    "built",
    "construí",
    "improved",
    "mejoré",
    "reduced",
    "reduje",
    "increased",
    "aumenté",
    "optimized",
    "optimicé",
    "launched",
    "lancé",
    "coordinated",
    "coordiné",
    "migrated",
    "migré",
    "automated",
    "automaticé",
    "mentoricé",
}

QUANT_RE = re.compile(
    r"(\d+(?:[.,]\d+)?\s*%|€\s*\d|\d+\s*€|\$\s*\d|\d+(?:[.,]\d+)?\s*(?:k|m|millones|million|millions|usuarios|personas|clientes|equipos|semanas|días|meses|hotels|entries))",
    re.IGNORECASE,
)


def _clamp(n: int) -> int:
    return max(0, min(100, n))


def _all_bullets(cv: CVData) -> list[str]:
    return [b.strip() for job in cv.experiencia for b in job.bullets if b.strip()]


def _year(value: str) -> int | None:
    match = re.search(r"(19|20)\d{2}", value or "")
    return int(match.group(0)) if match else None


def _years_experience(cv: CVData) -> int:
    from datetime import date

    now = date.today().year
    total = 0
    for job in cv.experiencia:
        start = _year(job.fechaInicio)
        end = now if job.actual else (_year(job.fechaFin) or now)
        if start:
            total += max(0, end - start)
    if total:
        return total
    mentioned = re.search(r"(\d+)\s*(?:años|anos|years)", (cv.resumen or "").lower())
    return int(mentioned.group(1)) if mentioned else 0


def _seniority(cv: CVData) -> str:
    text = " ".join(
        [
            cv.personalInfo.cargo or "",
            cv.resumen or "",
            " ".join(job.cargo for job in cv.experiencia),
        ]
    ).lower()
    years = _years_experience(cv)
    if any(w in text for w in ("staff", "principal", "director", "head of", "cto", "vp")):
        return "Staff / dirección"
    if any(w in text for w in ("junior", "jr.", "becario", "intern", "estudiante")) and years < 4:
        return "Junior"
    if any(w in text for w in ("senior", "sr.", "lead", "líder", "tech lead")) or years >= 5:
        return "Senior"
    if years < 2:
        return "Junior"
    return "Mid"


def heuristic_analysis(
    cv: CVData, signals: FormatSignals | None = None
) -> tuple[ScoreBreakdown, list[Improvement], str]:
    signals = signals or FormatSignals(file_type="edited", extraction_quality="good")
    improvements: list[Improvement] = []
    personal = cv.personalInfo

    format_score = 94 if signals.file_type == "edited" else 92
    if signals.file_type != "edited":
        if signals.has_multi_column:
            format_score -= 25
            improvements.append(
                Improvement(
                    severity="alta",
                    title="Evitar el diseño a dos columnas",
                    items=[
                        "El original parece tener dos columnas. Pasa el contenido a una sola columna en el editor.",
                        "Los ATS leen de arriba abajo y mezclan bloques de la izquierda con la derecha.",
                    ],
                )
            )
        if signals.has_tables:
            format_score -= 18
            improvements.append(
                Improvement(
                    severity="alta",
                    title="Sustituir tablas por texto lineal",
                    items=["Hay tablas en el documento. Muévelas a listas o frases: los parsers suelen saltárselas."],
                )
            )
        if signals.has_images:
            format_score -= 10
            improvements.append(
                Improvement(
                    severity="media",
                    title="Quitar imágenes y logos",
                    items=["El PDF incluye imágenes. No aportan keywords y a veces tapan texto cercano."],
                )
            )
        if signals.extraction_quality == "poor":
            format_score -= 20
            improvements.append(
                Improvement(
                    severity="alta",
                    title="El archivo apenas tiene texto extraíble",
                    items=["Puede ser un escaneo. Usa un PDF con capa de texto o pega el contenido en Markdown."],
                )
            )
        if signals.page_count > 2:
            format_score -= 8
            improvements.append(
                Improvement(
                    severity="baja",
                    title="Acortar el CV a una o dos páginas",
                    items=["Condensa roles antiguos: los más recientes pesan más para el parser y para la persona."],
                )
            )

    if not personal.email and not personal.telefono:
        format_score -= 15
        improvements.append(
            Improvement(
                severity="alta",
                title="Añadir datos de contacto",
                items=["Falta email y teléfono. Sin ellos el ATS no puede completar el perfil del candidato."],
            )
        )
    elif not personal.email:
        format_score -= 6
        improvements.append(
            Improvement(
                severity="media",
                title="Añadir un email profesional",
                items=["Es el campo de contacto que más usan los ATS y los reclutadores."],
            )
        )
    if not personal.nombre:
        format_score -= 10
        improvements.append(
            Improvement(
                severity="alta",
                title="Incluir el nombre completo en la cabecera",
                items=["No se detectó el nombre. Sin él el parseo del candidato queda incompleto."],
            )
        )
    if not personal.linkedin and not personal.website:
        improvements.append(
            Improvement(
                severity="baja",
                title="Añadir portfolio o LinkedIn",
                items=["Un enlace aumenta la ratio de respuesta, sobre todo en roles de producto e ingeniería."],
            )
        )

    bullets = _all_bullets(cv)
    quantified = [b for b in bullets if QUANT_RE.search(b)]
    experience_score = 40
    if cv.experiencia:
        experience_score += 15
    if bullets:
        experience_score += 10
        ratio = len(quantified) / max(len(bullets), 1)
        experience_score += int(ratio * 30)
        if ratio < 0.35:
            company = next((j.empresa for j in cv.experiencia if j.empresa), "tu último puesto")
            improvements.append(
                Improvement(
                    severity="alta",
                    title=f"Cuantificar logros en {company}",
                    items=[
                        "Añade métricas (%, tiempo, usuarios, dinero) en los bullets: los ATS y las personas priorizan resultados medibles.",
                        "Sustituye tareas genéricas por impacto: qué cambió y en cuánto.",
                    ],
                )
            )

    starts_with_verb = 0
    for b in bullets:
        first = b.split()[0].lower().rstrip(":,.") if b.split() else ""
        if first in ACTION_VERBS or any(b.lower().startswith(v) for v in ACTION_VERBS):
            starts_with_verb += 1
    if bullets and starts_with_verb / len(bullets) < 0.5:
        improvements.append(
            Improvement(
                severity="media",
                title="Empezar cada logro con un verbo de acción",
                items=["Usa Lideré, Reduje, Lancé, Implementé, Built, Led… Evita «responsable de» o «participación en»."],
            )
        )

    missing_dates = sum(1 for job in cv.experiencia if not job.fechaInicio or (not job.fechaFin and not job.actual))
    if missing_dates:
        experience_score -= 8
        improvements.append(
            Improvement(
                severity="media",
                title="Completar fechas de cada puesto",
                items=["Los ATS usan el historial temporal para filtrar. Indica inicio, fin o marca «actual»."],
            )
        )

    if not cv.experiencia:
        experience_score = 20
        improvements.append(
            Improvement(
                severity="alta",
                title="Añadir experiencia laboral estructurada",
                items=["Incluye al menos un puesto con empresa, cargo, fechas y 2–4 logros."],
            )
        )

    skills = flatten_skills(cv)
    stack_score = 30 + min(50, len(skills) * 4)
    if len(skills) < 8:
        improvements.append(
            Improvement(
                severity="alta",
                title="Ampliar keywords en la sección de habilidades",
                items=[
                    "Lista lenguajes, frameworks, bases de datos, herramientas y prácticas con el nombre exacto del mercado.",
                    "Separa las skills en grupos: un parser las indexa mejor que un párrafo único.",
                ],
            )
        )

    skill_l = {s.lower() for s in skills}
    exp_text = " ".join(bullets + [job.cargo for job in cv.experiencia]).lower()
    mentioned = sum(1 for s in skill_l if s in exp_text)
    if skills and mentioned / len(skills) < 0.25:
        stack_score -= 10
        improvements.append(
            Improvement(
                severity="baja",
                title="Repetir las skills clave dentro de la experiencia",
                items=["Varias habilidades no aparecen en los logros. El ATS da más peso a lo que se usa en contexto."],
            )
        )

    keywords_score = 45
    if personal.cargo:
        keywords_score += 15
    else:
        improvements.append(
            Improvement(
                severity="media",
                title="Añadir un título profesional",
                items=["Los ATS lo tratan como cargo objetivo. Ejemplo: «Software Engineer» o «Product Designer»."],
            )
        )
    if cv.resumen and skills:
        hits = sum(1 for s in skill_l if s in cv.resumen.lower())
        keywords_score += min(25, hits * 4)
    elif not cv.resumen:
        improvements.append(
            Improvement(
                severity="baja",
                title="Ajuste menor en el extracto",
                items=[
                    "Un resumen de 3–4 líneas con rol, años y stack ayuda al parser. Si el resto del CV está completo, no es bloqueante."
                ],
            )
        )
    if cv.educacion:
        keywords_score += 8
    if cv.idiomas:
        missing_level = [i.idioma for i in cv.idiomas if i.idioma and not i.nivel]
        keywords_score += 5
        if missing_level:
            improvements.append(
                Improvement(
                    severity="media",
                    title="Precisar nivel de idioma",
                    items=[
                        f"{', '.join(missing_level)} aparece sin nivel — añade el nivel (B2, C1) y si tienes certificación."
                    ],
                )
            )

    old_roles = [j for j in cv.experiencia if (_year(j.fechaFin) or 9999) < 2016]
    if old_roles:
        improvements.append(
            Improvement(
                severity="baja",
                title="Condensar experiencia anterior a 2016",
                items=["Los roles más antiguos ocupan casi el mismo espacio que los recientes. Resúmelos en una línea."],
            )
        )

    score = ScoreBreakdown(
        keywords=_clamp(keywords_score),
        format=_clamp(format_score),
        experience=_clamp(experience_score),
        stack=_clamp(stack_score),
        overall=0,
        label="",
        summary="",
    )
    score.overall = _clamp(
        round(score.keywords * 0.25 + score.format * 0.25 + score.experience * 0.30 + score.stack * 0.20)
    )
    score.label = score_label(score.overall)
    return score, improvements[:8], _seniority(cv)
